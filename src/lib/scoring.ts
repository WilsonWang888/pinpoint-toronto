import { MAX_ROUND_SCORE, SCORE_DECAY_M, SHAPE_TOLERANCE_M } from "./config";
import { distanceToShapesM, haversineM } from "./geo";
import type { LatLng, Place, RoundResult } from "./types";

/** 100 inside the place's radius, decaying exponentially with distance beyond it. */
export function scoreForDistance(distanceM: number, radiusM = 0): number {
  const beyond = Math.max(0, distanceM - radiusM);
  return Math.round(MAX_ROUND_SCORE * Math.exp(-beyond / SCORE_DECAY_M));
}

/**
 * Distance used for scoring and display: to the edge of the place's outline
 * if it has one, otherwise to its point (less its radius when scoring).
 */
export function scoreGuess(place: Place, guess: LatLng): RoundResult {
  if (place.shape?.length) {
    const raw = distanceToShapesM(guess, place.shape);
    const distanceM = raw <= SHAPE_TOLERANCE_M ? 0 : raw;
    return { placeId: place.id, guess, distanceM, score: scoreForDistance(distanceM) };
  }
  const distanceM = haversineM(place, guess);
  return {
    placeId: place.id,
    guess,
    distanceM,
    score: scoreForDistance(distanceM, place.radiusM),
  };
}

export const totalScore = (results: RoundResult[]) =>
  results.reduce((sum, r) => sum + r.score, 0);

export const TIERS: { min: number; title: string }[] = [
  { min: 470, title: "Human Streetcar Map" },
  { min: 400, title: "Born and Raised in the 6ix" },
  { min: 300, title: "TTC Regular" },
  { min: 200, title: "Weekend Tourist" },
  { min: 100, title: "Took the 504 the Wrong Way" },
  { min: 0, title: "Lost on the Gardiner" },
];

export function titleForScore(total: number): string {
  return TIERS.find((t) => total >= t.min)!.title;
}

/** 🟩 80+, 🟨 40–79, 🟥 under 40 */
export const scoreEmoji = (score: number) => (score >= 80 ? "🟩" : score >= 40 ? "🟨" : "🟥");
