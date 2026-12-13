import { describe, expect, it } from "vitest";
import { computeMetrics, type MetricsEvent } from "@/lib/metrics";

// Noon on Toronto day `offset` relative to "today" (2026-12-12).
const NOW = new Date("2026-12-12T20:00:00Z"); // 3 pm in Toronto
const at = (offset: number) => new Date(Date.UTC(2026, 11, 12 + offset, 17, 0, 0)); // 12:00 EST
const e = (who: string, offset: number, name: string, props: Record<string, unknown> = {}): MetricsEvent => ({ who, at: at(offset), name, props });

// Same scenario as the SQL test for admin_metrics() (0006_admin_metrics.sql).
const EVENTS: MetricsEvent[] = [
  e("a", -2, "puzzle_start"),
  e("a", -2, "puzzle_complete", { total: 300 }),
  e("a", -1, "puzzle_start"),
  e("a", -1, "puzzle_complete", { total: 400 }),
  e("a", -1, "share", { share_id: "sid1" }),
  e("a", 0, "puzzle_start"),
  e("a", 0, "round_complete", { place: "cn-tower", category: "landmark", score: 90, distance_m: 100 }),
  e("a", 0, "round_complete", { place: "kensington", category: "neighbourhood", score: 20, distance_m: 3000 }),
  e("a", 0, "round_complete", { place: "cn-tower", category: "landmark", score: 5, distance_m: 9000, archive: true }),
  e("a", 0, "puzzle_start", { archive: true }),
  e("a", 0, "puzzle_complete", { total: 200 }),
  e("a", 0, "page_view"),
  e("b", -1, "puzzle_start"),
  e("b", -1, "round_complete", { place: "cn-tower", category: "landmark", score: 50, distance_m: 500 }),
  e("b", -1, "page_view"),
  e("ana", -9, "puzzle_start"),
  e("ana", -3, "puzzle_start"),
  e("v", 0, "page_view"),
  e("f", -1, "share_open", { share_id: "sid1", first_visit: true }),
  e("f", 0, "share_open", { share_id: "sid1" }),
  e("w", 0, "sign_up"),
];

describe("admin metrics", () => {
  it("matches the database function's numbers", () => {
    const m = computeMetrics(EVENTS, 7, NOW);
    expect(m.from).toBe("2026-12-06");
    expect(m.to).toBe("2026-12-12");
    expect(m.totals).toEqual({
      visitors: 3,
      players: 3,
      new_players: 2,
      plays: 5,
      completions: 3,
      completion_rate: 60,
      avg_score: 300,
      sign_ups: 1,
      shares: 1,
      share_opens: 2,
    });
    expect(m.returns.next_day).toEqual({ players: 4, returned: 2, rate: 50 });
    expect(m.returns.next_week).toEqual({ players: 1, returned: 1, rate: 100 });
    expect(m.places).toEqual([
      { place: "kensington", category: "neighbourhood", rounds: 1, avg_score: 20, median_m: 3000, avg_m: 3000 },
      { place: "cn-tower", category: "landmark", rounds: 2, avg_score: 70, median_m: 300, avg_m: 300 },
    ]);
    expect(m.daily).toHaveLength(7);
    expect(m.daily[6]).toEqual({ d: "2026-12-12", visitors: 2, players: 1, completions: 1, avg_score: 200, sign_ups: 1, shares: 0, share_opens: 1 });
  });

  it("handles no data and clamps the period", () => {
    const m = computeMetrics([], 500, NOW);
    expect(m.days).toBe(90);
    expect(m.totals.completion_rate).toBeNull();
    expect(m.totals.avg_score).toBeNull();
    expect(m.returns.next_day).toEqual({ players: 0, returned: 0, rate: null });
    expect(m.places).toEqual([]);
    expect(m.daily).toHaveLength(90);
  });

  it("counts browsers that shared a visitor key as one", () => {
    const m = computeMetrics(
      [
        e("p1", 0, "page_view", { vk: "K1" }),
        e("p2", 0, "page_view", { vk: "K1" }),
        e("p3", 0, "puzzle_start", { vk: "K1" }),
        e("o1", 0, "page_view", { vk: "K2" }),
        e("x", 0, "page_view"),
      ],
      1,
      NOW,
    );
    expect(m.totals.visitors).toBe(3);
    expect(m.totals.players).toBe(1);
  });
});
