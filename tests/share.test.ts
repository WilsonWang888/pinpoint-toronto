import { describe, expect, it } from "vitest";
import { decodeResult, encodeResult, shareText } from "@/lib/share";
import type { RoundResult } from "@/lib/types";

const r = (score: number): RoundResult => ({ placeId: "x", guess: { lat: 0, lng: 0 }, distanceM: 0, score });

describe("share codes", () => {
  it("round-trips", () => {
    const code = encodeResult(12, [r(87), r(45), r(0), r(100), r(9)]);
    expect(code).toBe("12-87-45-0-100-9");
    expect(decodeResult(code)).toEqual({ number: 12, scores: [87, 45, 0, 100, 9] });
  });
  it("rejects junk", () => {
    expect(decodeResult("abc")).toBeNull();
    expect(decodeResult("1-200")).toBeNull();
    expect(decodeResult("1-1-1-1-1-1-1")).toBeNull();
  });
  it("builds share text with squares and a link", () => {
    const t = shareText(3, [r(90), r(50), r(10), r(100), r(0)]);
    expect(t).toContain("I just got 250/500 on the Pinpoint Toronto game! (#3)");
    expect(t).toContain("🟩🟨🟥🟩🟥");
    expect(t).toMatch(/\/r\/3-90-50-10-100-0$/);
  });
  it("links sample puzzles to the home page", () => {
    const t = shareText(-4, [r(10)], "Sample 26");
    expect(t).toContain("(Sample 26)");
    expect(t).not.toContain("/r/");
  });
});
