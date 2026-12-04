# Pinpoint Toronto

A daily Toronto geography game, inspired by [Pinpoint SF](https://pinpointsf.com/).
Every day you get five places (a neighbourhood, a landmark, a park, somewhere to
eat or drink, and a cross street) and drop a pin on an unlabelled map of
Toronto. The closer you are, the more points you get: up to 100 a round,
500 a day.

## Getting started

```bash
npm install      # also copies the MapLibre worker into public/maplibre/
npm run dev      # http://localhost:3000
```

In development, add `?date=YYYY-MM-DD` to `/play` to try another day's puzzle.

| Script              | What it does                    |
| ------------------- | ------------------------------- |
| `npm run dev`       | Dev server                      |
| `npm run build`     | Production build                |
| `npm test`          | Unit tests (Vitest)             |
| `npm run lint`      | ESLint                          |
| `npm run typecheck` | TypeScript                      |

## Stack

- **Next.js 16** (App Router, Cache Components) + React 19 + TypeScript
- **MapLibre GL** with free OpenStreetMap vector tiles from
  [OpenFreeMap](https://openfreemap.org/), no API key. Labels are hidden so the
  map doesn't give answers away. Override the style with `NEXT_PUBLIC_MAP_STYLE_URL`.
- **localStorage** for streaks and history (no backend yet)

## Project layout

```
src/
  app/                 routes: / (home), /play, manifest
  components/          Game, GameMap (MapLibre), HomeStats, Countdown
  data/
    places.ts          the place database (seed set, coordinates unverified)
    schedule.ts        hand-picked puzzles by date
  lib/
    config.ts          timezone, launch date, round order, scoring, map settings
    daily.ts           Toronto-time date keys, puzzle numbers, daily selection
    scoring.ts         distance → points, title tiers
    geo.ts             haversine distance, formatting
    storage.ts         saved games, streak, average
tests/                 Vitest unit tests
docs/ROADMAP.md        what's next
```

## How a puzzle is chosen

Puzzle #1 was 3 December 2026. Each day (midnight Toronto time) uses the
entry in `src/data/schedule.ts` if there is one, otherwise a deterministic
shuffle seeded by the date, so everyone gets the same five places.

## Scoring

`score = 100 × e^(−d / 1200 m)`, where `d` is the distance beyond the place's
`radiusM` (neighbourhoods and big parks get a radius, so any guess inside them
counts as perfect). Tune `SCORE_DECAY_M` in `src/lib/config.ts`.

## Adding places

Add an entry to `src/data/places.ts`. Check the coordinates on a map and set
`verified: true`. Photos go in `public/places/` with a credit and licence in
`image`.
