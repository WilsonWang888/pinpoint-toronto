import { describe, expect, it } from "vitest";
import { ROUND_ORDER } from "@/lib/config";
import { addDays, autoPick, dailyPool, dateKeyFor, msUntilNextPuzzle, puzzleFor, puzzleNumberFor } from "@/lib/daily";
import { PLACES } from "@/data/places";
import { SCHEDULE } from "@/data/schedule";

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
  it("never repeats a place within a category until the deck runs out", () => {
    for (const cat of ROUND_ORDER) {
      const n = dailyPool(cat).length;
      const ids = Array.from({ length: n }, (_, i) => autoPick(cat, addDays("2026-12-03", i)).id);
      expect(new Set(ids).size).toBe(n);
    }
  });
  it("only uses well-known places in daily puzzles", () => {
    for (let i = 0; i < 400; i++) {
      for (const p of puzzleFor(addDays("2026-12-03", i)).places) expect(p.tier, p.id).toBe(1);
    }
  });
  it("uses the schedule when a day has one", () => {
    for (const [day, ids] of Object.entries(SCHEDULE)) {
      expect(puzzleFor(day).places.map((p) => p.id)).toEqual(ids);
    }
  });
});

describe("places data", () => {
  it("has unique ids, coordinates in Toronto and a blurb", () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES) {
      expect(p.lat, p.id).toBeGreaterThan(43.57);
      expect(p.lat, p.id).toBeLessThan(43.86);
      expect(p.lng, p.id).toBeGreaterThan(-79.65);
      expect(p.lng, p.id).toBeLessThan(-79.1);
      expect(p.blurb.length, p.id).toBeGreaterThan(20);
    }
  });
  it("has at least 50 places in every category", () => {
    for (const cat of ROUND_ORDER) {
      expect(PLACES.filter((p) => p.category === cat).length, cat).toBeGreaterThanOrEqual(50);
    }
  });
  it("has at least 25 well-known places in every category", () => {
    for (const cat of ROUND_ORDER) expect(dailyPool(cat).length, cat).toBeGreaterThanOrEqual(25);
  });
  it("outlines every well-known neighbourhood, with its point inside or near it", async () => {
    const { distanceToShapesM } = await import("@/lib/geo");
    for (const p of PLACES.filter((x) => x.category === "neighbourhood" && x.tier === 1)) {
      expect(p.shape, p.id).toBeTruthy();
      expect(distanceToShapesM(p, p.shape!), p.id).toBeLessThan(300);
    }
  });
  it("credits every photo", () => {
    for (const p of PLACES.filter((x) => x.image)) {
      expect(p.image!.license, p.id).toBeTruthy();
      expect(p.image!.sourceUrl, p.id).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });
  it("places each park's point near its outline", async () => {
    const { distanceToShapesM } = await import("@/lib/geo");
    for (const p of PLACES.filter((x) => x.shape)) {
      expect(distanceToShapesM(p, p.shape!), p.id).toBeLessThan(600);
    }
  });
});
