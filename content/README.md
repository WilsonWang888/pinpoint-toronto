# Place content

One TSV per category: `id  name  source  radius_m  blurb` (tab-separated).

- **source** says how the coordinates were looked up:
  - `w:<Wikipedia title>`: Wikipedia/Wikidata coordinates and photo
  - `a:<street address>`: OpenStreetMap (Nominatim) by name + address
  - `n:<search text>`: OpenStreetMap (Nominatim) search
  - `x:<Street A>|<Street B>`: the intersection of two OpenStreetMap streets (OSM API)
- **radius_m**: guesses within this distance score full points (neighbourhoods). Parks use their OpenStreetMap outline instead.

`resolved.json` holds the looked-up results (coordinates, park outlines, Wikimedia Commons photo + credit) keyed by id. Hand fixes go in `overrides.json`, which wins over `resolved.json`.

Run `npm run build:places` to regenerate `src/data/places.json`. Places without resolved coordinates are skipped with a warning.
