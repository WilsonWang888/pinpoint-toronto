import type { RoundResult } from "./types";

const KEY = "pinpoint-toronto:v1";

export interface DayRecord {
  dateKey: string;
  results: RoundResult[];
  total: number;
  completed: boolean;
}

export interface SavedState {
  days: Record<string, DayRecord>;
}

const empty = (): SavedState => ({ days: {} });

/** Browser-only. Storage can be unavailable (private mode, quotas), so never throw. */
export function loadState(): SavedState {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...empty(), ...JSON.parse(raw) } : empty();
  } catch {
    return empty();
  }
}

export function saveDay(record: DayRecord): void {
  try {
    const state = loadState();
    state.days[record.dateKey] = record;
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function prevDateKey(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Consecutive completed days ending today (or yesterday, if today isn't played yet). */
export function currentStreak(state: SavedState, todayKey: string): number {
  let key = state.days[todayKey]?.completed ? todayKey : prevDateKey(todayKey);
  let streak = 0;
  while (state.days[key]?.completed) {
    streak++;
    key = prevDateKey(key);
  }
  return streak;
}

export function averageScore(state: SavedState): number | null {
  const done = Object.values(state.days).filter((d) => d.completed);
  if (done.length === 0) return null;
  return Math.round(done.reduce((s, d) => s + d.total, 0) / done.length);
}
