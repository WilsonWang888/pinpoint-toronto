import type { LatLng, Polygon } from "./types";

const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "40 m", "850 m", "1.2 km", "14 km" */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  if (m < 10_000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m / 1000)} km`;
}

/** Ray-casting point-in-ring test. Ring is [lng, lat][]. */
function inRing(p: LatLng, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p.lat !== yj > p.lat && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Inside the outer ring and not inside any hole. */
export function inPolygon(p: LatLng, poly: Polygon): boolean {
  if (!poly.length || !inRing(p, poly[0])) return false;
  return !poly.slice(1).some((hole) => inRing(p, hole));
}

/**
 * Approximate distance in metres from a point to the nearest edge of a set of
 * polygons (0 if inside). Uses a local equirectangular projection, which is
 * accurate to well under 1% at city scale.
 */
export function distanceToShapesM(p: LatLng, shapes: Polygon[]): number {
  if (shapes.some((s) => inPolygon(p, s))) return 0;
  const kx = EARTH_RADIUS_M * toRad(1) * Math.cos(toRad(p.lat));
  const ky = EARTH_RADIUS_M * toRad(1);
  let best = Infinity;
  for (const poly of shapes) {
    for (const ring of poly) {
      for (let i = 1; i < ring.length; i++) {
        const ax = (ring[i - 1][0] - p.lng) * kx;
        const ay = (ring[i - 1][1] - p.lat) * ky;
        const bx = (ring[i][0] - p.lng) * kx;
        const by = (ring[i][1] - p.lat) * ky;
        const dx = bx - ax;
        const dy = by - ay;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
        const d = Math.hypot(ax + t * dx, ay + t * dy);
        if (d < best) best = d;
      }
    }
  }
  return best;
}
