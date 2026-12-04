// Builds src/data/places.json from content/*.tsv + content/resolved.json
// (+ content/overrides.json). See content/README.md.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const CATEGORIES = ["neighbourhood", "landmark", "park", "eats", "intersection"];
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {});
const resolved = read("content/resolved.json");
const overrides = read("content/overrides.json");
const tiers = read("content/tiers.json");

/** content/neighbourhood-shapes.txt: id<TAB>ring|ring, points "lng,lat" as
 * 1e-4° offsets from (-79, 43), e.g. "4077,6565" = -79.4077, 43.6565. */
const neighbourhoodShapes = {};
if (existsSync("content/neighbourhood-shapes.txt")) {
  for (const line of readFileSync("content/neighbourhood-shapes.txt", "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [id, rings] = line.split("\t");
    neighbourhoodShapes[id] = rings.split("|").map((ring) => [
      ring.trim().split(/\s+/).map((pt) => {
        const [x, y] = pt.split(",").map(Number);
        return [+(-79 - x / 1e4).toFixed(4), +(43 + y / 1e4).toFixed(4)];
      }),
    ]);
  }
}

const LICENSE_URLS = {
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 2.5": "https://creativecommons.org/licenses/by-sa/2.5/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  FAL: "https://artlibre.org/licence/lal/en/",
};

/** Wikimedia Commons thumbnail URL (same scheme Commons uses). */
export function commonsThumb(file, width = 960, originalWidth = Infinity) {
  const name = file.replace(/ /g, "_");
  const md5 = createHash("md5").update(name).digest("hex");
  const path = `${md5[0]}/${md5.slice(0, 2)}/${encodeURIComponent(name)}`;
  if (originalWidth <= width) return `https://upload.wikimedia.org/wikipedia/commons/${path}`;
  const suffix = /\.(svg|tiff?)$/i.test(name) ? ".png" : /\.webp$/i.test(name) ? ".webp" : "";
  return `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/${width}px-${encodeURIComponent(name)}${suffix}`;
}

/** A 32-sided polygon approximating a circle (GeoJSON ring of [lng, lat]). */
function circle(lat, lng, radiusM, sides = 32) {
  const ring = [];
  for (let i = 0; i <= sides; i++) {
    const a = (2 * Math.PI * i) / sides;
    const dLat = (radiusM * Math.cos(a)) / 111320;
    const dLng = (radiusM * Math.sin(a)) / (111320 * Math.cos((lat * Math.PI) / 180));
    ring.push([+(lng + dLng).toFixed(5), +(lat + dLat).toFixed(5)]);
  }
  return [[ring]];
}

const places = [];
const missing = [];
for (const category of CATEGORIES) {
  const rows = readFileSync(`content/${category}.tsv`, "utf8").split("\n").filter((l) => l.trim());
  for (const row of rows) {
    const [id, name, source, radius, blurb] = row.split("\t");
    const r = { ...resolved[id], ...overrides[id] };
    if (typeof r.lat !== "number" || typeof r.lng !== "number") {
      missing.push(id);
      continue;
    }
    const place = { id, name, category, lat: r.lat, lng: r.lng, blurb };
    if (source.startsWith("a:")) place.address = source.slice(2);
    if (Number(radius) > 0) place.radiusM = Number(radius);
    let shape = r.shape ?? neighbourhoodShapes[id];
    // Neighbourhoods are areas: give ones without an outline a circle of their radius.
    if (!shape && category === "neighbourhood" && Number(radius) > 0) shape = circle(r.lat, r.lng, Number(radius));
    if (shape) {
      place.shape = shape;
      delete place.radiusM;
    }
    else if (category === "park") place.radiusM = Number(radius) || r.radiusM || 150;
    if (r.img) {
      const [file, artist, license, width] = r.img;
      place.image = {
        src: commonsThumb(file, 960, width),
        credit: artist || "Unknown photographer",
        license,
        licenseUrl: LICENSE_URLS[license],
        sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`,
      };
    }
    place.tier = tiers[id] ?? 2;
    place.source = r.src ?? "manual";
    place.verified = r.verified ?? r.src !== "manual";
    places.push(place);
  }
}

writeFileSync("src/data/places.json", JSON.stringify(places, null, 0).replace(/},{"id"/g, '},\n{"id"') + "\n");
const counts = Object.fromEntries(CATEGORIES.map((c) => [c, places.filter((p) => p.category === c).length]));
console.log(`places.json: ${places.length} places`, counts, `${places.filter((p) => p.image).length} with photos`);
const wellKnown = Object.fromEntries(CATEGORIES.map((c) => [c, places.filter((p) => p.category === c && p.tier === 1).length]));
console.log("well known (daily):", wellKnown);
const shaped = places.filter((p) => p.category === "neighbourhood" && p.shape);
console.log(`neighbourhood outlines: ${shaped.length}`);
if (missing.length) console.warn(`Skipped (no coordinates yet): ${missing.join(", ")}`);
