import { MAX_DAILY_SCORE, SITE_URL } from "./config";
import { scoreEmoji, totalScore } from "./scoring";
import type { RoundResult } from "./types";

/** "12-87-45-0-100-9": puzzle number then the five round scores. */
export function encodeResult(number: number, results: RoundResult[]): string {
  return [number, ...results.map((r) => r.score)].join("-");
}

export function decodeResult(code: string): { number: number; scores: number[] } | null {
  const parts = code.split("-").map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
  const [number, ...scores] = parts;
  if (scores.length > 5 || scores.some((s) => s > 100)) return null;
  return { number, scores };
}

export function shareText(number: number, results: RoundResult[]): string {
  const squares = results.map((r) => scoreEmoji(r.score)).join("");
  return `Pinpoint Toronto #${number}: ${totalScore(results)}/${MAX_DAILY_SCORE}\n${squares}\n${SITE_URL}/r/${encodeResult(number, results)}`;
}
