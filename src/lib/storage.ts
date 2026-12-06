import type { RoundResult } from "./types";

const KEY = "pinpoint-toronto:v1";

export interface DayRecord {
  dateKey: string;
  results: RoundResult[];
  total: number;
  completed: boolean;
  /** Played from the archive (after its day). Counts toward the average, not streaks. */
  archived?: boolean;
}

export interface SavedState {
  days: Record<string, DayRecord>;
  /** Badge shown next to your name. */
  featuredBadge?: string;
  /** Has seen the how-to-play screen. */
  seenTutorial?: boolean;
  /** Earned badges already announced. */
  announcedBadges?: string[];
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

/** Erases game history, streaks and badges saved in this browser. */
export function clearState(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function saveState(state: SavedState): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function updateState(fn: (s: SavedState) => void): SavedState {
  const s = loadState();
  fn(s);
  saveState(s);
  return s;
}

export function saveDay(record: DayRecord): void {
  updateState((s) => {
    s.days[record.dateKey] = record;
  });
}

function prevDateKey(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Consecutive completed days ending today (or yesterday, if today isn't played yet). */
export function currentStreak(state: SavedState, todayKey: string): number {
  const onTime = (k: string) => state.days[k]?.completed && !state.days[k]?.archived;
  let key = onTime(todayKey) ? todayKey : prevDateKey(todayKey);
  let streak = 0;
  while (onTime(key)) {
    streak++;
    key = prevDateKey(key);
  }
  return streak;
}

export function longestStreak(state: SavedState): number {
  const keys = Object.values(state.days)
    .filter((d) => d.completed && !d.archived)
    .map((d) => d.dateKey)
    .sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const k of keys) {
    run = prev && prevDateKey(k) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function averageScore(state: SavedState): number | null {
  const done = Object.values(state.days).filter((d) => d.completed);
  if (done.length === 0) return null;
  return Math.round(done.reduce((s, d) => s + d.total, 0) / done.length);
}

export function bestScore(state: SavedState): number | null {
  const done = Object.values(state.days).filter((d) => d.completed);
  return done.length ? Math.max(...done.map((d) => d.total)) : null;
}
