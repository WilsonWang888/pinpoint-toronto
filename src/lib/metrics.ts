import { addDays, dateKeyFor } from "./daily";
import type { AdminMetrics, MetricsDay, PlaceDifficulty, ReturnRate } from "./backend/types";

/** One logged event, reduced to what the metrics need. `who` is the account id, else the browser id. */
export interface MetricsEvent {
  who: string;
  at: Date;
  name: string;
  props: Record<string, unknown>;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const pct = (a: number, b: number) => (b ? round1((100 * a) / b) : null);
function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length / 2;
  return s.length % 2 ? s[Math.floor(m)] : (s[m - 1] + s[m]) / 2;
}

/**
 * The /admin Metrics numbers, computed the same way as the admin_metrics()
 * database function (supabase/migrations/0006_admin_metrics.sql). Used by the
 * demo backend (0007_visitor_counts.sql's visitor-key merging included). Days are Toronto days; archive games are left out of the daily
 * numbers; retention counts any puzzle started.
 */
export function computeMetrics(events: MetricsEvent[], days: number, now = new Date()): AdminMetrics {
  const n = Math.min(Math.max(Math.round(days), 1), 90);
  const today = dateKeyFor(now);
  const from = addDays(today, -(n - 1));
  // Browsers that shared a visitor key (props.vk, see /api/vk) count as one: the earliest-sorting id.
  const byKey = new Map<string, Set<string>>();
  for (const e of events) if (typeof e.props.vk === "string") byKey.set(e.props.vk, (byKey.get(e.props.vk) ?? new Set()).add(e.who));
  const canon = new Map<string, string>();
  for (const group of byKey.values()) {
    const min = [...group].sort()[0];
    for (const w of group) if (!canon.has(w) || min < canon.get(w)!) canon.set(w, min);
  }
  const ev = events.map((e) => ({ ...e, who: canon.get(e.who) ?? e.who, d: dateKeyFor(e.at), archive: e.props.archive === true }));
  const win = ev.filter((e) => e.d >= from && e.d <= today);
  const key = (e: { who: string; d: string }) => `${e.who}|${e.d}`;

  const plays = new Map(win.filter((e) => e.name === "puzzle_start" && !e.archive).map((e) => [key(e), e]));
  const done = new Map<string, { who: string; d: string; total: number }>();
  for (const e of win) {
    if (e.name !== "puzzle_complete" || e.archive || typeof e.props.total !== "number") continue;
    const prev = done.get(key(e));
    done.set(key(e), { who: e.who, d: e.d, total: Math.max(prev?.total ?? -1, e.props.total) });
  }
  const visits = new Map(win.filter((e) => e.name === "page_view").map((e) => [key(e), e]));
  const shares = win.filter((e) => e.name === "share");
  const opens = new Map(
    win.filter((e) => e.name === "share_open" && e.props.share_id).map((e) => [`${e.props.share_id}|${e.who}|${e.d}`, e]),
  );
  const signUps = win.filter((e) => e.name === "sign_up");

  const firstPlay = new Map<string, string>();
  for (const e of ev) if (e.name === "puzzle_start" && (!firstPlay.has(e.who) || e.d < firstPlay.get(e.who)!)) firstPlay.set(e.who, e.d);

  const active = new Set(ev.filter((e) => e.name === "puzzle_start").map(key));
  const activePairs = [...active].map((k) => {
    const i = k.lastIndexOf("|");
    return { who: k.slice(0, i), d: k.slice(i + 1) };
  });
  const returns = (lo: string, hi: string, span: number): ReturnRate => {
    const cohort = activePairs.filter((a) => a.d >= lo && a.d <= hi);
    const back = cohort.filter((a) => Array.from({ length: span }, (_, i) => addDays(a.d, i + 1)).some((d) => active.has(`${a.who}|${d}`)));
    return { players: cohort.length, returned: back.length, rate: pct(back.length, cohort.length) };
  };

  const daily: MetricsDay[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) {
    const doneToday = [...done.values()].filter((x) => x.d === d);
    const a = avg(doneToday.map((x) => x.total));
    daily.push({
      d,
      visitors: [...visits.values()].filter((x) => x.d === d).length,
      players: [...plays.values()].filter((x) => x.d === d).length,
      completions: doneToday.length,
      avg_score: a === null ? null : round1(a),
      sign_ups: signUps.filter((x) => x.d === d).length,
      shares: shares.filter((x) => x.d === d).length,
      share_opens: [...opens.values()].filter((x) => x.d === d).length,
    });
  }

  const byPlace = new Map<string, { category: string | null; scores: number[]; dists: number[] }>();
  for (const e of win) {
    if (e.name !== "round_complete" || e.archive || typeof e.props.place !== "string" || typeof e.props.score !== "number") continue;
    const p = byPlace.get(e.props.place) ?? { category: typeof e.props.category === "string" ? e.props.category : null, scores: [], dists: [] };
    p.scores.push(e.props.score);
    if (typeof e.props.distance_m === "number") p.dists.push(e.props.distance_m);
    byPlace.set(e.props.place, p);
  }
  const places: PlaceDifficulty[] = [...byPlace.entries()]
    .map(([place, p]) => {
      const med = median(p.dists);
      const am = avg(p.dists);
      return {
        place,
        category: p.category,
        rounds: p.scores.length,
        avg_score: round1(avg(p.scores)!),
        median_m: med === null ? null : Math.round(med),
        avg_m: am === null ? null : Math.round(am),
      };
    })
    .sort((a, b) => a.avg_score - b.avg_score || b.rounds - a.rounds);

  const doneTotals = [...done.values()].map((x) => x.total);
  const a = avg(doneTotals);
  return {
    days: n,
    from,
    to: today,
    totals: {
      visitors: new Set([...visits.values()].map((x) => x.who)).size,
      players: new Set([...plays.values()].map((x) => x.who)).size,
      new_players: [...firstPlay.values()].filter((d) => d >= from).length,
      plays: plays.size,
      completions: done.size,
      completion_rate: pct([...plays.keys()].filter((k) => done.has(k)).length, plays.size),
      avg_score: a === null ? null : round1(a),
      sign_ups: signUps.length,
      shares: shares.length,
      share_opens: opens.size,
    },
    daily,
    returns: {
      next_day: returns(addDays(today, -n), addDays(today, -1), 1),
      next_week: returns(addDays(today, -7 - (n - 1)), addDays(today, -7), 7),
    },
    places,
  };
}
