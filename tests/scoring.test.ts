import { describe, expect, it } from "vitest";
import { scoreForDistance, titleForScore } from "@/lib/scoring";

describe("scoreForDistance", () => {
  it("gives full points for a perfect guess", () => {
    expect(scoreForDistance(0)).toBe(100);
  });
  it("gives full points anywhere inside the radius", () => {
    expect(scoreForDistance(400, 500)).toBe(100);
  });
  it("decreases with distance", () => {
    expect(scoreForDistance(500)).toBeGreaterThan(scoreForDistance(2000));
    expect(scoreForDistance(30_000)).toBe(0);
  });
});

describe("titleForScore", () => {
  it("maps totals to tiers", () => {
    expect(titleForScore(0)).toBe("Lost on the Gardiner");
    expect(titleForScore(500)).toBe("Human Streetcar Map");
  });
});
