import { describe, expect, it } from "vitest";
import { ROUND_ORDER } from "@/lib/config";
import { dateKeyFor, msUntilNextPuzzle, puzzleFor, puzzleNumberFor } from "@/lib/daily";
import { PLACES } from "@/data/places";

describe("daily puzzle", () => {
  it("uses Toronto time for the date", () => {
    // 03:00 UTC on Dec 4 is still Dec 3 in Toronto (UTC-5).
    expect(dateKeyFor(new Date("2026-12-04T03:00:00Z"))).toBe("2026-12-03");
  });
  it("numbers puzzles from launch", () => {
    expect(puzzleNumberFor("2026-12-03")).toBe(1);
    expect(puzzleNumberFor("2027-01-01")).toBe(30);
  });
  it("is deterministic and follows the round order", () => {
    const a = puzzleFor("2027-03-14");
    const b = puzzleFor("2027-03-14");
    expect(a.places.map((p) => p.id)).toEqual(b.places.map((p) => p.id));
    expect(a.places.map((p) => p.category)).toEqual(ROUND_ORDER);
  });
  it("counts down to Toronto midnight", () => {
    // 23:00 Toronto time -> one hour left.
    expect(msUntilNextPuzzle(new Date("2026-12-04T04:00:00Z"))).toBe(3_600_000);
  });
});

describe("places data", () => {
  it("has unique ids and coordinates inside Toronto", () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES) {
      expect(p.lat).toBeGreaterThan(43.58);
      expect(p.lat).toBeLessThan(43.86);
      expect(p.lng).toBeGreaterThan(-79.64);
      expect(p.lng).toBeLessThan(-79.11);
    }
  });
});
