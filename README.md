# Pinpoint Toronto

A daily Toronto geography game, inspired by [Pinpoint SF](https://pinpointsf.com/).
Every day you get five places (a neighbourhood, a landmark, a park, somewhere to
eat or drink, and a cross street) and drop a pin on an unlabelled map of
Toronto. The closer you are, the more points you get: up to 100 a round,
500 a day.

## Features

- **Daily puzzle**: five rounds, new at midnight Toronto time, curated schedule for the first month
- **~315 places**: daily puzzles use all 64 neighbourhoods plus hand-picked well-known landmarks, parks, cross streets and eats & drinks (famous, historic or trendy spots); the rest are in Practice/Explore. Coordinates from Wikipedia/Wikidata/OpenStreetMap, park outlines, and ~160 Creative Commons photo clues
- **Scoring** by distance, with full points anywhere inside a park or neighbourhood outline (highlighted on the reveal)
- **Results**: title tiers, share text with a link and Open Graph card, "Today's map" of all answers
- **Practice mode** by category, with or without photos, plus "retry missed"
- **Explore** map of every place
- **Stats & badges** (14 badges), featured badge, streaks
- **Settings**: dark mode, sound effects, map zoom speed, install to home screen
- **PWA**: installable, works offline once visited
- **Accounts** (email + password, magic link, optional Google; usernames): streaks and history saved across devices, friend codes and invite links, friends leaderboards (today / this week / streaks). Runs as a local demo until Supabase is configured ([docs/SUPABASE.md](docs/SUPABASE.md))
- Credits, privacy and terms pages

## Getting started

```bash
npm install      # also copies the MapLibre worker into public/maplibre/
npm run dev      # http://localhost:3000
```

In development, add `?date=YYYY-MM-DD` to `/play` to try another day's puzzle.

**Dev toggle (temporary):** in `npm run dev` there's a *Dev* switch in the
top-right corner. Turning it on gives today a random set of places (🎲 rerolls)
and resets today's results; turning it off goes back to the real puzzle, also
with today's results reset. Dev-mode games are kept separately and don't count
toward stats, streaks, badges or leaderboards. It's hidden in production builds
unless `NEXT_PUBLIC_DEV_TOOLS=1`. Remove `src/components/DevToggle.tsx` and
`src/lib/dev.ts` when you no longer need it.

| Script                 | What it does                                          |
| ---------------------- | ----------------------------------------------------- |
| `npm run dev`          | Dev server                                            |
| `npm run build`        | Production build                                      |
| `npm test`             | Unit tests (Vitest)                                   |
| `npm run lint`         | ESLint                                                |
| `npm run typecheck`    | TypeScript                                            |
| `npm run build:places` | Rebuild `src/data/places.json` from `content/`        |
| `npm run schedule`     | Extend the curated schedule (`src/data/schedule.json`) |

### Environment variables (all optional)

Copy `.env.example` to `.env.local`.

| Variable                         | Purpose                                         |
| -------------------------------- | ----------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`           | Absolute URL used in share links and OG tags    |
| `NEXT_PUBLIC_CONTACT_EMAIL`      | Public contact address (hidden if unset)        |
| `NEXT_PUBLIC_SUPABASE_URL` / `_ANON_KEY` | Real accounts & friends, see [docs/SUPABASE.md](docs/SUPABASE.md) |
| `NEXT_PUBLIC_DEMO_ACCOUNTS`      | `0` turns off the demo accounts used when Supabase isn't set up |
| `NEXT_PUBLIC_MAP_STYLE_URL` / `_DARK` | Different MapLibre styles                  |

## Stack

- **Next.js 16** (App Router, Cache Components) + React 19 + TypeScript
- **MapLibre GL** with free OpenStreetMap vector tiles from [OpenFreeMap](https://openfreemap.org/), no API key. Labels are hidden during play.
- **localStorage** for history, settings and badges; **Supabase** (optional) for accounts and friends
- **Vitest** for unit tests

## Project layout

```
content/               place sources (TSV per category) + resolved coordinates/photos
scripts/               build-places, make-schedule, copy-maplibre-worker
supabase/migrations/   database schema + row-level security
src/
  app/                 routes: / /play /practice /explore /profile /friends /settings
                       /credits /privacy /terms /r/[code] (shared results), OG images, manifest
  components/          Game, RoundView, MapView, Results, TodayMap, Practice, Explore, ...
  data/                places.json (generated), schedule.json
  lib/                 config, daily, scoring, geo, storage, badges, settings, sound,
                       share, backend (Supabase)
public/                icons, service worker
tests/                 Vitest unit tests
docs/                  ROADMAP.md, SUPABASE.md
```

## How a puzzle is chosen

Puzzle #1 was 3 December 2026. Each day (midnight Toronto time) uses the entry
in `src/data/schedule.json` if there is one. Otherwise each category is dealt
from a seeded shuffle ("deck"), so no place repeats until every place in that
category has been used.

Adding places reshuffles future unscheduled days, so before adding content
after launch, lock in upcoming days with `npm run schedule <start> <days>`.

## Scoring

`score = 100 × e^(−d / 1200 m)`. For parks and neighbourhoods, `d`
is the distance to the edge of the outline (0 inside it, or within 40 m of the
edge). For other places it's the distance to the point, minus the place's
`radiusM`.

## Well-known places

`content/tiers.json` marks the places used in daily puzzles (tier 1). All
neighbourhoods are in (obscure ones are fine there). Landmarks, parks and cross
streets were picked by hand with Wikipedia page views as a guide; eats & drinks
were picked for familiarity: famous, historic, or trendy spots. Everything else is tier 2: still in Practice ("Include deep cuts")
and Explore. Change `DAILY_MAX_TIER` in `src/lib/config.ts` to let them back
into daily puzzles.

Neighbourhood outlines live in `content/neighbourhood-shapes.txt`: City of
Toronto neighbourhood boundaries where they match the everyday name,
OpenStreetMap boundaries, or outlines built from bounding streets (corners are
OSM street intersections) or a corridor along the main street. Neighbourhoods without one get a circle of
their `radius_m`. Tune `SCORE_DECAY_M` in
`src/lib/config.ts`.

## Adding or fixing places

See [content/README.md](content/README.md). In short: add a row to the right
TSV, put coordinates (and optionally a Commons photo) in
`content/overrides.json`, and run `npm run build:places`. Eats & drinks should
be re-checked every few months for closures.

## Credits

Map data © OpenStreetMap contributors. Photos from Wikimedia Commons, credited
on the `/credits` page. Inspired by Pinpoint SF; not affiliated with it.
