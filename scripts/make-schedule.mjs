// Fills src/data/schedule.json with hand-checkable picks for upcoming days.
//   node scripts/make-schedule.mjs [startDate] [days]
// Existing entries are kept, so it's safe to re-run. Rules:
//  - only well-known places (tier 1)
//  - no place repeats within the schedule
//  - photo places first (they make better clues)
//  - no two answers on the same day within 400 m of each other
// Review the output, swap anything you don't like, and commit it.
import { readFileSync, writeFileSync } from "node:fs";

const ORDER = ["neighbourhood", "landmark", "park", "eats", "intersection"];
const places = JSON.parse(readFileSync("src/data/places.json", "utf8"));
const schedulePath = "src/data/schedule.json";
const schedule = JSON.parse(readFileSync(schedulePath, "utf8"));
const start = process.argv[2] ?? "2026-12-03";
const days = Number(process.argv[3] ?? 31);

const byId = new Map(places.map((p) => [p.id, p]));
const used = new Set(Object.values(schedule).flat());
const dist = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
// Deterministic shuffle so re-runs give the same result.
let seed = 20261203;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const decks = Object.fromEntries(
  ORDER.map((c) => [
    c,
    places
      .filter((p) => p.category === c && p.tier === 1 && !used.has(p.id))
      .map((p) => ({ p, k: (p.image ? 0 : 1) + rand() }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.p),
  ]),
);

const addDays = (k, n) => new Date(Date.parse(`${k}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
for (let i = 0; i < days; i++) {
  const key = addDays(start, i);
  if (schedule[key]) continue;
  const picks = [];
  for (const c of ORDER) {
    const deck = decks[c];
    const idx = deck.findIndex((p) => picks.every((q) => dist(p, byId.get(q)) > 400));
    if (idx < 0) throw new Error(`Ran out of ${c} places on ${key}`);
    picks.push(deck.splice(idx, 1)[0].id);
  }
  schedule[key] = picks;
}
const sorted = Object.fromEntries(Object.entries(schedule).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(schedulePath, JSON.stringify(sorted, null, 2) + "\n");
console.log(`schedule.json: ${Object.keys(sorted).length} days`);
