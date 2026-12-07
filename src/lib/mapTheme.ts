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

// "Red Rocket" map: warm cream land, soft blue water, fresh green parks.
export const LIGHT: Palette = {
  background: "#fbf5ea",
  water: "#9ec9f0",
  park: "#bfe3a6",
  grass: "#c6e6ae",
  wood: "#b2d99a",
  cemetery: "#cfe6bd",
  pitch: "#d2e9bf",
  sand: "#f3e3b5",
  residential: "#f4ecdc",
  // Buildings lighter than the ground, with a soft outline, so they stand out.
  building: "#ffffff",
  buildingOutline: "#d8ccb6",
  roadMinor: "#ffffff",
  roadMajor: "#ffffff",
  roadCasing: "#e3d8c3",
  rail: "#d6cbb7",
};

// "Night Skyline" map: charcoal land, deep blue water, dark green parks.
export const DARK: Palette = {
  background: "#1c2129",
  water: "#1d3b57",
  park: "#1f3b2c",
  grass: "#21402f",
  wood: "#1e3a2a",
  cemetery: "#1d3528",
  pitch: "#203a2c",
  sand: "#3a3527",
  residential: "#1a1f27",
  building: "#262d38",
  buildingOutline: "#343d4b",
  roadMinor: "#2b323d",
  roadMajor: "#353e4b",
  roadCasing: "#11151b",
  rail: "#323a46",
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
