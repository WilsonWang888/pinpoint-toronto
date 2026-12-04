import { describe, expect, it } from "vitest";
import { earnedBadges } from "@/lib/badges";
import { currentStreak, longestStreak, type SavedState } from "@/lib/storage";

const day = (dateKey: string, scores: number[]) => ({
  dateKey,
  completed: true,
  total: scores.reduce((a, b) => a + b, 0),
  results: scores.map((score, i) => ({ placeId: `p${i}`, guess: { lat: 0, lng: 0 }, distanceM: 0, score })),
});

describe("streaks", () => {
  const s: SavedState = {
    days: {
      "2026-12-01": day("2026-12-01", [10, 10, 10, 10, 10]),
      "2026-12-02": day("2026-12-02", [10, 10, 10, 10, 10]),
      "2026-12-03": day("2026-12-03", [10, 10, 10, 10, 10]),
      "2026-12-05": day("2026-12-05", [10, 10, 10, 10, 10]),
    },
  };
  it("counts the current run", () => {
    expect(currentStreak(s, "2026-12-05")).toBe(1);
    expect(currentStreak(s, "2026-12-06")).toBe(1);
    expect(currentStreak(s, "2026-12-07")).toBe(0);
  });
  it("finds the longest run", () => {
    expect(longestStreak(s)).toBe(3);
  });
});

describe("badges", () => {
  it("awards badges from history", () => {
    const s: SavedState = {
      days: {
        "2026-12-01": day("2026-12-01", [100, 95, 92, 90, 50]),
        "2026-12-02": day("2026-12-02", [10, 10, 10, 10, 10]),
        "2026-12-03": day("2026-12-03", [10, 10, 10, 10, 10]),
      },
    };
    const b = earnedBadges(s, "2026-12-03");
    expect(b.has("first-day")).toBe(true);
    expect(b.has("bullseye")).toBe(true);
    expect(b.has("hat-trick")).toBe(true);
    expect(b.has("400-club")).toBe(true);
    expect(b.has("streak-3")).toBe(true);
    expect(b.has("perfect-day")).toBe(false);
    expect(b.has("ten-days")).toBe(false);
  });
});
