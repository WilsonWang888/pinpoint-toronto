/**
 * Hand-picked puzzles by date (Toronto time). Each entry lists place ids in
 * ROUND_ORDER: neighbourhood, landmark, park, eats, intersection.
 * Dates not listed fall back to a seeded random pick (see lib/daily.ts).
 */
export const SCHEDULE: Record<string, string[]> = {
  "2026-12-03": [
    "kensington-market",
    "cn-tower",
    "trinity-bellwoods",
    "st-lawrence-market-carousel",
    "yonge-dundas",
  ],
};
