# Roadmap

## Foundation ✅
- [x] Next.js + TypeScript scaffold, git repo
- [x] MapLibre map of Toronto, unlabelled, fenced to the city
- [x] Daily puzzle: 5 rounds, Toronto timezone
- [x] Distance scoring, title tiers, results screen, share text
- [x] Streak and average in localStorage

## Content ✅
- [x] ~310 places across five categories (60+ each), each with a short write-up
- [x] Coordinates checked against Wikipedia/Wikidata and OpenStreetMap (Nominatim, OSM API for exact street intersections); `source` recorded per place
- [x] Creative Commons photo clues from Wikimedia Commons for ~160 places, with photographer + licence credited in-game and on /credits
- [x] Park outlines from OpenStreetMap: a guess anywhere inside a park is a direct hit; distance is measured to the park's edge
- [x] No-repeat selection (per-category decks) for unscheduled days
- [x] Curated schedule for the first month (Dec 3 2026 – Jan 2 2027), photo places first, no same-day answers within 400 m

## Game ✅
- [x] How-to-play screen (first visit + from Settings)
- [x] Practice mode by category and photo filter, session average, retry missed
- [x] Explore map of all places with category filters and place cards
- [x] 14 badges, featured badge, stats page with history and longest streak
- [x] Settings: dark mode (system/light/dark, dark map), sound effects, map zoom speed
- [x] "Today's map" of all five answers and your guesses
- [x] Share link `/r/<code>` with an Open Graph result card; site-wide OG image

## Platform ✅ (deploy deferred)
- [x] App icons (incl. maskable + Apple), manifest with shortcuts, install prompt
- [x] Service worker: offline play, cached tiles and photos
- [x] Supabase backend (optional): magic-link sign-in, friend codes, friends leaderboard, score sync, RLS ([SUPABASE.md](SUPABASE.md))
- [x] Report-a-problem form (400 chars) on every reveal and in Settings
- [x] Privacy, terms and credits pages
- [ ] Deploy (Vercel) and custom domain, *skipped for now*

## Next up (ideas)
- Outlines for the remaining (tier 2) neighbourhoods
- Revisit difficulty: let some deep cuts back into daily puzzles, or mix one hard round a day
- More places in the inner suburbs (Scarborough, Etobicoke, North York), especially eats
- Re-check eats & drinks for closures every few months
- Photos for intersections and eats (own photos, or Commons uploads)
- Archive of past puzzles
- Weekly/all-time friends leaderboards
- Server-side score validation if leaderboards ever go public
