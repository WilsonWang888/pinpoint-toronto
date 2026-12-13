import type { Category } from "./types";

export const GAME_TIMEZONE = "America/Toronto";

/** Puzzle #1 is played on this date (Toronto time). */
export const LAUNCH_DATE_KEY = "2026-12-03";

/** Order of rounds in each daily puzzle. */
export const ROUND_ORDER: Category[] = [
  "neighbourhood",
  "landmark",
  "park",
  "eats",
  "intersection",
];

export const CATEGORY_LABELS: Record<Category, string> = {
  neighbourhood: "Neighbourhood",
  landmark: "Landmark",
  park: "Park",
  eats: "Eats & Drinks",
  intersection: "Cross Street",
};

export const CATEGORY_COLORS: Record<Category, string> = {
  // Keep in sync with --c-* in globals.css (colour-blind-safe set).
  neighbourhood: "#8b4db4",
  landmark: "#833124",
  park: "#437f5c",
  eats: "#9c6318",
  intersection: "#1b3675",
};

export const SITE_NAME = "Pinpoint Toronto";
/** Public contact address shown on the site. Leave empty to hide. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
/**
 * Absolute site URL, used in share links and Open Graph tags. On Vercel it
 * falls back to the project's production domain (pinpointtoronto.ca).
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");
/** Host name of SITE_URL. Usage stats are only logged there (not on vercel.app or preview addresses). */
export const SITE_HOST = new URL(SITE_URL).hostname;

/**
 * The archive also offers this many sample puzzles from before launch, so
 * there's something to play while the real archive builds up. Set to 0 later.
 */
export const ARCHIVE_SAMPLE_DAYS = 30;

/** Only places at or below this tier appear in daily puzzles (see Place.tier). */
export const DAILY_MAX_TIER = 1;

/** Guesses this close to the edge of an outline still count as inside. */
export const SHAPE_TOLERANCE_M = 40;

export const MAX_ROUND_SCORE = 100;
export const MAX_DAILY_SCORE = MAX_ROUND_SCORE * ROUND_ORDER.length;

/**
 * Distance (m, beyond a place's radius) at which a guess is worth ~37% of
 * full points. Smaller = harsher.
 */
export const SCORE_DECAY_M = 1200;

/** Rough City of Toronto bounding box, used to frame and fence the map. */
export const TORONTO_BOUNDS: [[number, number], [number, number]] = [
  [-79.64, 43.58], // SW [lng, lat]
  [-79.11, 43.86], // NE
];
export const TORONTO_MAX_BOUNDS: [[number, number], [number, number]] = [
  [-79.85, 43.48],
  [-78.9, 43.96],
];
export const TORONTO_CENTER: [number, number] = [-79.3832, 43.6532];

/**
 * Free OpenStreetMap vector tiles, no API key. Override with
 * NEXT_PUBLIC_MAP_STYLE_URL (e.g. a MapTiler or Stadia style).
 */
export const MAP_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ??
  "https://tiles.openfreemap.org/styles/positron";

export const MAP_STYLE_URL_DARK =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL_DARK ?? "https://tiles.openfreemap.org/styles/dark";

/** Hide street/place labels so the map doesn't give answers away. */
export const HIDE_MAP_LABELS = true;
