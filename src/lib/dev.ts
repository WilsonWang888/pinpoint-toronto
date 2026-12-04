"use client";

/**
 * Developer mode (temporary). When on, today's puzzle is a random pick from
 * every category and plays in a sandbox: results are kept separately and
 * don't count toward stats, streaks, badges or friends leaderboards.
 *
 * The toggle shows in `npm run dev`, or in a production build when
 * NEXT_PUBLIC_DEV_TOOLS=1.
 */
import { useEffect, useState } from "react";
import { ROUND_ORDER } from "./config";
import { puzzleNumberFor, shuffled } from "./daily";
import type { DailyPuzzle, RoundResult } from "./types";
import { updateState } from "./storage";
import { PLACES } from "@/data/places";

export const DEV_TOOLS =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_TOOLS === "1";

const KEY = "pinpoint-toronto:dev";
const EVENT = "pinpoint-dev-change";

export interface DevState {
  enabled: boolean;
  /** Seed for the random puzzle; a new one on every enable/reroll. */
  seed: string;
  /** Sandbox results for the random puzzle. */
  results: RoundResult[];
}

const OFF: DevState = { enabled: false, seed: "", results: [] };

export function loadDev(): DevState {
  if (!DEV_TOOLS) return OFF;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...OFF, ...JSON.parse(raw) } : OFF;
  } catch {
    return OFF;
  }
}

function save(s: DevState) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Clears today's real result so the normal puzzle can be replayed too. */
function resetToday(dateKey: string) {
  updateState((s) => {
    delete s.days[dateKey];
  });
}

const newSeed = () => Math.random().toString(36).slice(2, 10);

/** Turn dev mode on/off. Either way, today's results are reset. */
export function setDevEnabled(enabled: boolean, dateKey: string) {
  resetToday(dateKey);
  save(enabled ? { enabled: true, seed: newSeed(), results: [] } : OFF);
}

/** New random places for today, with a clean slate. */
export function rerollDev(dateKey: string) {
  resetToday(dateKey);
  save({ enabled: true, seed: newSeed(), results: [] });
}

export function saveDevResults(results: RoundResult[]) {
  save({ ...loadDev(), results });
}

/** Dev state that re-renders when it changes (this tab or another). */
export function useDev(): DevState {
  const [state, setState] = useState<DevState>(OFF);
  useEffect(() => {
    const sync = () => setState(loadDev());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return state;
}

/** One random place per category, seeded so a reload keeps the same picks. */
export function randomPuzzle(dateKey: string, seed: string): DailyPuzzle {
  const places = ROUND_ORDER.map(
    (category) => shuffled(PLACES.filter((p) => p.category === category), `dev:${seed}:${category}`)[0],
  );
  return { dateKey, number: puzzleNumberFor(dateKey), places };
}
