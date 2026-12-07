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

/**
 * Clipboard message, e.g.
 *   I just got 312/500 on the Pinpoint Toronto game! (#12)
 *   🟩🟨🟥🟩🟨
 *   https://…/r/12-…
 * Sample (pre-launch) puzzles link to the home page. `via` is a share id
 * appended as ?via=… so opens of the link can be counted.
 */
export function shareText(number: number, results: RoundResult[], label = `#${number}`, via?: string): string {
  const squares = results.map((r) => scoreEmoji(r.score)).join("");
  const base = number >= 1 ? `${SITE_URL}/r/${encodeResult(number, results)}` : SITE_URL;
  // ?via= lets us count who opens a shared link (src/lib/analytics.ts).
  const link = via ? `${base}${number >= 1 ? "" : "/"}?via=${via}` : base;
  return `I just got ${totalScore(results)}/${MAX_DAILY_SCORE} on the Pinpoint Toronto game! (${label})\n${squares}\n${link}`;
}
