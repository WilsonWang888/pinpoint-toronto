import { describe, expect, it } from "vitest";
import { ARCHIVE_SAMPLE_DAYS, ROUND_ORDER } from "@/lib/config";
import { ARCHIVE_START, archiveDates, formatDateKey, isSample, puzzleFor, puzzleLabel } from "@/lib/daily";
import { averageScore, currentStreak, longestStreak, type SavedState } from "@/lib/storage";

describe("archive", () => {
  it("labels real and sample puzzles", () => {
    expect(puzzleLabel("2026-12-03")).toBe("#1");
    expect(puzzleLabel("2026-12-02")).toBe(`Sample ${ARCHIVE_SAMPLE_DAYS}`);
    expect(puzzleLabel(ARCHIVE_START)).toBe("Sample 1");
    expect(isSample("2026-12-02")).toBe(true);
    expect(isSample("2026-12-03")).toBe(false);
  });
  it("lists past days newest first, back to the first sample", () => {
    const d = archiveDates("2026-12-05");
    expect(d[0]).toBe("2026-12-04");
    expect(d[d.length - 1]).toBe(ARCHIVE_START);
    expect(d).not.toContain("2026-12-05");
  });
  it("builds full puzzles for sample days", () => {
    for (const day of archiveDates("2026-12-03")) {
      const p = puzzleFor(day);
      expect(p.places.map((x) => x.category)).toEqual(ROUND_ORDER);
      for (const x of p.places) expect(x.tier, `${day} ${x.id}`).toBe(1);
    }
  });
  it("formats dates", () => {
    expect(formatDateKey("2026-12-03")).toMatch(/Thu.*Dec.*3.*2026/);
  });
  it("counts archive games toward the average but not streaks", () => {
    const rec = (dateKey: string, total: number, archived = false) => ({
      dateKey, total, completed: true, results: [], ...(archived ? { archived: true } : {}),
    });
    const s: SavedState = {
      days: {
        "2026-12-01": rec("2026-12-01", 100, true),
        "2026-12-02": rec("2026-12-02", 200, true),
        "2026-12-03": rec("2026-12-03", 300),
      },
    };
    expect(currentStreak(s, "2026-12-03")).toBe(1);
    expect(longestStreak(s)).toBe(1);
    expect(averageScore(s)).toBe(200);
  });
});
