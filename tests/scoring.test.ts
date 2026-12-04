import { describe, expect, it } from "vitest";
import { scoreEmoji, scoreForDistance, scoreGuess, titleForScore } from "@/lib/scoring";
import type { Place } from "@/lib/types";

const park: Place = {
  id: "test-park",
  name: "Test Park",
  category: "park",
  lat: 43.65,
  lng: -79.4,
  blurb: "",
  verified: true,
  // ~800 m × 1.1 km box
  shape: [[[[-79.405, 43.645], [-79.395, 43.645], [-79.395, 43.655], [-79.405, 43.655], [-79.405, 43.645]]]],
};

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

describe("scoreGuess with an outline", () => {
  it("is a direct hit anywhere inside the shape", () => {
    const r = scoreGuess(park, { lat: 43.6535, lng: -79.4035 });
    expect(r.distanceM).toBe(0);
    expect(r.score).toBe(100);
  });
  it("counts a guess just outside the edge as inside", () => {
    // ~25 m north of the top edge
    expect(scoreGuess(park, { lat: 43.65523, lng: -79.4 }).score).toBe(100);
  });
  it("measures from the edge, not the centre", () => {
    // 0.001° lat ≈ 111 m north of the top edge.
    const r = scoreGuess(park, { lat: 43.656, lng: -79.4 });
    expect(r.distanceM).toBeGreaterThan(100);
    expect(r.distanceM).toBeLessThan(125);
  });
});

describe("titles and emoji", () => {
  it("maps totals to tiers", () => {
    expect(titleForScore(0)).toBe("Lost on the Gardiner");
    expect(titleForScore(500)).toBe("Human Streetcar Map");
  });
  it("colours rounds", () => {
    expect([scoreEmoji(95), scoreEmoji(50), scoreEmoji(10)]).toEqual(["🟩", "🟨", "🟥"]);
  });
});
