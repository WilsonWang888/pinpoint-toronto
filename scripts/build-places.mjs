// Builds src/data/places.json from content/*.tsv + content/resolved.json
// (+ content/overrides.json). See content/README.md.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const CATEGORIES = ["neighbourhood", "landmark", "park", "eats", "intersection"];
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {});
const resolved = read("content/resolved.json");
const overrides = read("content/overrides.json");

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
    if (r.shape) place.shape = r.shape;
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
    place.source = r.src ?? "manual";
    place.verified = r.verified ?? r.src !== "manual";
    places.push(place);
  }
}

writeFileSync("src/data/places.json", JSON.stringify(places, null, 0).replace(/},{"id"/g, '},\n{"id"') + "\n");
const counts = Object.fromEntries(CATEGORIES.map((c) => [c, places.filter((p) => p.category === c).length]));
console.log(`places.json: ${places.length} places`, counts, `${places.filter((p) => p.image).length} with photos`);
if (missing.length) console.warn(`Skipped (no coordinates yet): ${missing.join(", ")}`);
