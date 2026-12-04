import type { Map as MLMap } from "maplibre-gl";

/**
 * Recolours the OpenFreeMap base styles (positron / dark), which are nearly
 * greyscale, so water reads blue, parks green and beaches sandy, like Pinpoint
 * SF. Also adds the green-space layers positron leaves out (OpenMapTiles puts
 * city parks in `landcover` grass / `landuse` park, not the `park` layer).
 * Missing layers are skipped, so a different base style still works.
 */

interface Palette {
  background: string;
  water: string;
  park: string;
  grass: string;
  wood: string;
  cemetery: string;
  pitch: string;
  sand: string;
  residential: string;
  building: string;
  buildingOutline: string;
  roadMinor: string;
  roadMajor: string;
  roadCasing: string;
  rail: string;
}

export const LIGHT: Palette = {
  background: "#ebe6da",
  water: "#9ccbe8",
  park: "#b5dc9b",
  grass: "#bfe0a8",
  wood: "#a8d18e",
  cemetery: "#c9e0b4",
  pitch: "#cde5b8",
  sand: "#f0e1b2",
  residential: "#e5dfd2",
  // Buildings lighter than the ground, with a soft outline, so they stand out.
  building: "#fefdfa",
  buildingOutline: "#cbc1ad",
  roadMinor: "#ffffff",
  roadMajor: "#ffffff",
  roadCasing: "#cfc7b7",
  rail: "#cdc5b5",
};

export const DARK: Palette = {
  background: "#111822",
  water: "#1c3a56",
  park: "#22442e",
  grass: "#244832",
  wood: "#21422d",
  cemetery: "#1f3529",
  pitch: "#223a2c",
  sand: "#3a3527",
  residential: "#141d28",
  building: "#2a394d",
  buildingOutline: "#3b506b",
  roadMinor: "#243242",
  roadMajor: "#2e3f52",
  roadCasing: "#1b2633",
  rail: "#2a3747",
};

const EXTRA_LAYERS = (p: Palette) => [
  { id: "pp-landuse-park", layer: "landuse", cls: "park", color: p.park },
  { id: "pp-cemetery", layer: "landuse", cls: "cemetery", color: p.cemetery },
  { id: "pp-pitch", layer: "landuse", cls: ["pitch", "track", "stadium"], color: p.pitch },
  { id: "pp-grass", layer: "landcover", cls: "grass", color: p.grass },
  { id: "pp-sand", layer: "landcover", cls: "sand", color: p.sand },
];

function paint(m: MLMap, id: string, prop: string, value: unknown) {
  if (!m.getLayer(id)) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    m.setPaintProperty(id, prop as any, value);
  } catch {
    /* property not valid for this layer type */
  }
}

export function applyMapTheme(m: MLMap, dark: boolean) {
  const p = dark ? DARK : LIGHT;
  const style = m.getStyle();
  const source = style.layers.find((l) => "source" in l && l.source === "openmaptiles") ? "openmaptiles" : null;

  if (source) {
    // Draw the extra green/sand areas just under rivers and buildings.
    const before = m.getLayer("waterway") ? "waterway" : m.getLayer("building") ? "building" : undefined;
    for (const x of EXTRA_LAYERS(p)) {
      if (m.getLayer(x.id) || (x.id === "pp-landuse-park" && m.getLayer("landuse_park"))) continue;
      m.addLayer(
        {
          id: x.id,
          type: "fill",
          source,
          "source-layer": x.layer,
          filter: Array.isArray(x.cls)
            ? ["in", ["get", "class"], ["literal", x.cls]]
            : ["==", ["get", "class"], x.cls],
          paint: { "fill-color": x.color, "fill-antialias": false },
        },
        before,
      );
    }
  }

  paint(m, "background", "background-color", p.background);
  paint(m, "water", "fill-color", p.water);
  paint(m, "waterway", "line-color", p.water);
  paint(m, "park", "fill-color", p.park);
  paint(m, "landuse_park", "fill-color", p.park);
  paint(m, "landcover_wood", "fill-color", p.wood);
  paint(m, "landuse_residential", "fill-color", p.residential);
  paint(m, "building", "fill-color", p.building);
  paint(m, "building", "fill-outline-color", p.buildingOutline);
  paint(m, "building", "fill-opacity", 1);
  paint(m, "road_area_pier", "fill-color", p.background);
  // The Island airport is pure black/white in the base styles.
  paint(m, "aeroway-area", "fill-color", p.residential);
  for (const id of ["aeroway-runway", "aeroway-taxiway"]) paint(m, id, "line-color", p.roadMajor);
  paint(m, "aeroway-runway-casing", "line-color", p.roadCasing);
  paint(m, "road_pier", "line-color", p.background);
  for (const id of ["highway_minor", "highway_path"]) paint(m, id, "line-color", p.roadMinor);
  for (const id of ["highway_major_inner", "highway_motorway_inner", "highway_motorway_bridge_inner"]) {
    paint(m, id, "line-color", p.roadMajor);
  }
  for (const id of ["highway_major_casing", "highway_motorway_casing", "highway_motorway_bridge_casing", "tunnel_motorway_casing"]) {
    paint(m, id, "line-color", p.roadCasing);
  }
  for (const id of ["railway", "railway_transit", "railway_service", "railway_minor"]) paint(m, id, "line-color", p.rail);
}
