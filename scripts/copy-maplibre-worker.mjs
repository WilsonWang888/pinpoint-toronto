// MapLibre resolves its worker relative to its own module URL, which breaks
// once Next.js bundles it. Serve the (self-contained) worker from /public.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/maplibre", { recursive: true });
copyFileSync(
  "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
  "public/maplibre/maplibre-gl-worker.mjs",
);
