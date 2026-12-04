import { describe, expect, it } from "vitest";
import { formatDistance, haversineM } from "@/lib/geo";

describe("haversineM", () => {
  it("is zero for the same point", () => {
    expect(haversineM({ lat: 43.65, lng: -79.38 }, { lat: 43.65, lng: -79.38 })).toBe(0);
  });
  it("measures CN Tower to Casa Loma at about 4.1 km", () => {
    const d = haversineM({ lat: 43.6426, lng: -79.3871 }, { lat: 43.678, lng: -79.4094 });
    expect(d).toBeGreaterThan(4000);
    expect(d).toBeLessThan(4500);
  });
});

describe("formatDistance", () => {
  it("formats metres and kilometres", () => {
    expect(formatDistance(43)).toBe("40 m");
    expect(formatDistance(1234)).toBe("1.2 km");
    expect(formatDistance(14_600)).toBe("15 km");
  });
});
