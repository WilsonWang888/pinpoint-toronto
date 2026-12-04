export type Category =
  | "neighbourhood"
  | "landmark"
  | "park"
  | "eats"
  | "intersection";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PlaceImage {
  /** Path under /public or an absolute URL. */
  src: string;
  /** Photographer / source credit shown under the photo. */
  credit: string;
  /** e.g. "CC BY-SA 4.0", "Own work", "Used with permission". */
  license?: string;
}

export interface Place extends LatLng {
  id: string;
  name: string;
  category: Category;
  /** Short write-up shown on the reveal screen. */
  blurb: string;
  address?: string;
  /**
   * Guesses within this many metres score full points. Use for large areas
   * (neighbourhoods, big parks) so a guess anywhere inside counts.
   */
  radiusM?: number;
  image?: PlaceImage;
  links?: { label: string; url: string }[];
  /** Coordinates have been checked against a map by a human. */
  verified: boolean;
}

export interface RoundResult {
  placeId: string;
  guess: LatLng;
  distanceM: number;
  score: number;
}

export interface DailyPuzzle {
  /** YYYY-MM-DD in America/Toronto. */
  dateKey: string;
  number: number;
  places: Place[];
}
