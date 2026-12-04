import data from "./schedule.json";

/**
 * Hand-picked puzzles by date (Toronto time). Each entry lists place ids in
 * ROUND_ORDER: neighbourhood, landmark, park, eats, intersection.
 * Generated/extended with `npm run schedule`, then reviewed by hand.
 * Dates not listed fall back to the deck in lib/daily.ts.
 */
export const SCHEDULE: Record<string, string[]> = data;
