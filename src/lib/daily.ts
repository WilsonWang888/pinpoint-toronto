import { GAME_TIMEZONE, LAUNCH_DATE_KEY, ROUND_ORDER } from "./config";
import { hashString, mulberry32 } from "./random";
import type { Category, DailyPuzzle, Place } from "./types";
import { PLACES } from "@/data/places";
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
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)!.value);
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

/** Puzzle #1 on LAUNCH_DATE_KEY, #2 the day after, … */
export function puzzleNumberFor(dateKey: string): number {
  return Math.round((keyToUtcMs(dateKey) - keyToUtcMs(LAUNCH_DATE_KEY)) / MS_PER_DAY) + 1;
}

/** Milliseconds until the next puzzle (midnight Toronto time). */
export function msUntilNextPuzzle(now: Date): number {
  const { hour, minute, second } = torontoParts(now);
  const elapsed = (hour * 3600 + minute * 60 + second) * 1000 + now.getMilliseconds();
  // Off by an hour on the two DST-change days; acceptable for a countdown.
  return MS_PER_DAY - elapsed;
}

const byCategory = (category: Category) =>
  PLACES.filter((p) => p.category === category);

/**
 * Picks one place per category. Uses the hand-curated SCHEDULE when a date is
 * listed there, otherwise a deterministic shuffle seeded by the date so every
 * player gets the same puzzle.
 */
export function puzzleFor(dateKey: string): DailyPuzzle {
  const scheduled = SCHEDULE[dateKey];
  const rand = mulberry32(hashString(`pinpoint-toronto:${dateKey}`));

  const places: Place[] = ROUND_ORDER.map((category, i) => {
    const wantedId = scheduled?.[i];
    const pool = byCategory(category);
    if (pool.length === 0) throw new Error(`No places in category "${category}"`);
    const fixed = wantedId && pool.find((p) => p.id === wantedId);
    return fixed || pool[Math.floor(rand() * pool.length)];
  });

  return { dateKey, number: puzzleNumberFor(dateKey), places };
}
