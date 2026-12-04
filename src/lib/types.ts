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
  /** e.g. "CC BY-SA 4.0". */
  license?: string;
  licenseUrl?: string;
  /** Page describing the photo (e.g. its Wikimedia Commons page). */
  sourceUrl?: string;
}

/** GeoJSON-style polygon: rings of [lng, lat], first ring is the outline. */
export type Polygon = [number, number][][];

export interface Place extends LatLng {
  id: string;
  name: string;
  category: Category;
  /** Short write-up shown on the reveal screen. */
  blurb: string;
  address?: string;
  /**
   * Guesses within this many metres score full points. Use for large areas
   * (neighbourhoods) so a guess anywhere inside counts.
   */
  radiusM?: number;
  /** Outline of the place (parks, neighbourhoods). A guess inside scores full points. */
  shape?: Polygon[];
  image?: PlaceImage;
  links?: { label: string; url: string }[];
  /**
   * How well known the place is: 1 = well known (eligible for the daily
   * puzzle), 2 = deeper cut (practice and explore only, for now).
   */
  tier?: 1 | 2;
  /** Where the coordinates came from (wikipedia, wikidata, osm, overpass, manual). */
  source?: string;
  /** Coordinates have been checked against a map or an authoritative source. */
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
