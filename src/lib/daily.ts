import { DAILY_MAX_TIER, GAME_TIMEZONE, LAUNCH_DATE_KEY, ROUND_ORDER } from "./config";
import { hashString, mulberry32 } from "./random";
import type { Category, DailyPuzzle, Place } from "./types";
import { PLACES, placeById } from "@/data/places";
import { SCHEDULE } from "@/data/schedule";

const MS_PER_DAY = 86_400_000;

function torontoParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: GAME_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Today's date in Toronto as YYYY-MM-DD. */
export function dateKeyFor(date: Date): string {
  const { year, month, day } = torontoParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const keyToUtcMs = (key: string) => Date.parse(`${key}T00:00:00Z`);

export function addDays(key: string, n: number): string {
  return new Date(keyToUtcMs(key) + n * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Puzzle #1 on LAUNCH_DATE_KEY, #2 the day after, … */
export function puzzleNumberFor(dateKey: string): number {
  return Math.round((keyToUtcMs(dateKey) - keyToUtcMs(LAUNCH_DATE_KEY)) / MS_PER_DAY) + 1;
}

export const dateKeyForPuzzle = (n: number) => addDays(LAUNCH_DATE_KEY, n - 1);

/** Milliseconds until the next puzzle (midnight Toronto time). */
export function msUntilNextPuzzle(now: Date): number {
  const { hour, minute, second } = torontoParts(now);
  const elapsed = (hour * 3600 + minute * 60 + second) * 1000 + now.getMilliseconds();
  // Off by an hour on the two DST-change days; acceptable for a countdown.
  return MS_PER_DAY - elapsed;
}

/** Seeded Fisher–Yates shuffle. */
export function shuffled<T>(items: T[], seed: string): T[] {
  const a = [...items];
  const rand = mulberry32(hashString(seed));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Places eligible for daily puzzles in a category (well-known ones for now). */
export const dailyPool = (category: Category) =>
  PLACES.filter((p) => p.category === category && (p.tier ?? 2) <= DAILY_MAX_TIER).sort((a, b) =>
    a.id.localeCompare(b.id),
  );

/**
 * The automatic pick for a category on a given day. Each category is a deck:
 * a seeded shuffle that is dealt one card a day, so no place repeats until
 * every place in that category has been used, then the deck is reshuffled.
 * Adding places changes future automatic picks, so lock upcoming days into
 * the schedule (npm run schedule) before adding content after launch.
 */
export function autoPick(category: Category, dateKey: string): Place {
  const deck = dailyPool(category);
  if (deck.length === 0) throw new Error(`No places in category "${category}"`);
  const day = Math.max(0, puzzleNumberFor(dateKey) - 1);
  const cycle = Math.floor(day / deck.length);
  return shuffled(deck, `pinpoint-toronto:${category}:${cycle}`)[day % deck.length];
}

/** Uses the curated SCHEDULE for the date when there is one, else the deck. */
export function puzzleFor(dateKey: string): DailyPuzzle {
  const scheduled = SCHEDULE[dateKey];
  const places: Place[] = ROUND_ORDER.map((category, i) => {
    const fixed = scheduled?.[i] ? placeById(scheduled[i]) : undefined;
    return fixed && fixed.category === category ? fixed : autoPick(category, dateKey);
  });
  return { dateKey, number: puzzleNumberFor(dateKey), places };
}
