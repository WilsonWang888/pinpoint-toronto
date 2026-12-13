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
- [x] Supabase backend (optional): email + password or magic-link sign-in, password reset, usernames (add friends by @username), optional Google, friend codes, friends leaderboard, score sync, RLS ([SUPABASE.md](SUPABASE.md))
- [x] Report-a-problem form (400 chars) on every reveal and in Settings
- [x] Privacy, terms and credits pages
- [x] Archive of past puzzles (30 pre-launch samples for now)
- [x] Friends leaderboards: today, this week, streaks

## Phase 1: Launch (blockers)
Done:
- [x] **Name check**: keeping "Pinpoint Toronto"; domain pinpointtoronto.ca bought (Cloudflare)
- [x] **Hosting**: Vercel project deploying from GitHub main, env vars set, pinpointtoronto.ca + www added (DNS at Cloudflare, DNS only), Supabase Site URL and redirect URLs
- [x] **Account deletion and data export**: Settings → Your data
- [x] **Error logging**: error boundaries + client errors on /admin (Sentry-ready)

To do, in order:
- [ ] **1. Content runway**: Urgent: the schedule ends Jan 2 2027. Extend it now from the current daily pool so the site never runs dry, then top it up after the audit below. ~25-40 well-known places per category is 1-2 months before repeats
- [ ] **2. Location difficulty audit**: an in-depth review of every daily (tier 1) place to confirm it's the right difficulty: is it well known enough, is the clue fair, is the photo a giveaway or misleading, is the pin and outline accurate. Re-tier anything too obscure or too easy, and decide whether some deep cuts (or one hard round a day) belong in dailies
- [ ] **3. Vet the uptown restaurants**: 21 eats outside downtown were added Dec 7 as practice/explore only (tier 2); check each is open, the pin is right and it's well known enough, then promote the good ones to dailies
- [ ] **4. Fine-tune the points algorithm**: today every round is 100·e^(−d/1200 m), with full points inside a neighbourhood or park outline. Try a decay per category (tight for eats and landmarks, looser for neighbourhoods and parks), a small full-points radius for buildings, and checking the curve against real guess distances once people are playing. Settle it before launch so scores and streaks stay comparable
- [ ] **5. Email**: Resend SMTP in Supabase, branded sign-in, confirmation and reset emails, raise auth rate limits. Needs the domain live
- [ ] **6. Security evaluation (in depth)**: review every Supabase RLS policy and security-definer function (can a user read or change someone else's profile, friends, scores, reports or events? can a non-admin reach admin data?); auth settings (rate limits, password rules, email enumeration, redirect URL allow-list, session length); check no secret keys ship to the browser and the service-role key is never used in the app; abuse limits on the events, client_errors and reports tables; escaping of user text (usernames, display names, reports); security headers (CSP, HSTS, frame-ancestors) on Vercel; `npm audit` and dependency updates; Vercel, Supabase, Cloudflare and GitHub accounts on 2FA. Do it once the code and auth settings above have settled, and fix what it finds before launch
- [ ] **7. Monitoring**: Sentry account (optional), uptime check on the live domain
- [ ] **8. Pre-launch cleanup**: remove dev toggle, demo accounts off, `ARCHIVE_SAMPLE_DAYS` to 0, set `LAUNCH_DATE_KEY`. Last step before launch
- [ ] **9. Admin metrics page**: a metrics tab on /admin with the numbers that matter at a glance: daily players and plays, completion rate, average score, new sign-ups, shares and share-link opens, next-day and next-week return rate, and the hardest and easiest places by average score, each over the last 7 / 30 days

## Phase 2: Polish
- [ ] UI polish / overhaul (done: header, desktop round layout, Red Rocket light + Night Skyline dark palette, buttons instead of text links, home card over a map of Toronto)
- [x] Accessibility: keyboard play (arrows + Enter on the map), screen-reader labels and announcements, accessible dialogs, colour-blind-safe category colours, text contrast, reduced motion; axe scan clean
- [ ] Real-device mobile testing and a Lighthouse pass

## Phase 3: Grow
- [x] Engagement logging: first-party events in Supabase with browser + server timestamps and user ids (pre-sign-in events linked at sign-in), opt-out in Settings; summarized on /admin; privacy page updated
- [x] Drop-off: daily puzzle funnel (visited → opened → rounds 1-5 → shared) and mid-puzzle exits by round, on /admin
- [x] Share-link tracking: ?via= on shared results and invites; opens, first-time visitors, plays and sign-ups per link, top sharers
- [ ] Retention view (come back next day / next week) and per-place difficulty table
- [ ] Daily reminders: web push and/or opt-in email (CASL consent)
- [x] Admin page: engagement, problem reports and errors with resolve buttons
- [ ] More content: inner suburbs, tier-2 neighbourhood outlines, photos for eats and intersections, closures check every few months
- [ ] Launch push: r/toronto, BlogTO/Narcity, social accounts

## Phase 4: Premium
- [ ] **Serve puzzles from the server first**: today every puzzle ships in the JS bundle, so the archive (and answers) can be read by anyone; paid unlocks and fair leaderboards need this
- [ ] Stripe Checkout + webhook writing to an entitlements table in Supabase
- [ ] Decide the offer: archive, unlimited practice, deeper stats, themes; keep the daily free
- [ ] Server-side score validation
- [ ] Terms for paid accounts, refunds; GST/HST once over the $30k small-supplier threshold

## Stretch goals
Nice to have, not needed for launch or growth.
- [ ] Self-host photo thumbnails instead of hotlinking Wikimedia
- [ ] Fallback if OpenFreeMap tiles are down
- [ ] Admin: edit places and schedule without code changes

## Ideas backlog
- All-time friends leaderboard, global leaderboard (needs Phase 4 validation)
