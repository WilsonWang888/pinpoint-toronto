# Setting up accounts & friends leaderboards (Supabase)

Until this is set up, the game runs **demo accounts**: sign-in, friends and
leaderboards work, but everything lives in your own browser (the "email" is a
button on screen, and Maya, Jordan, Priya and Samir are made-up friends).
Adding the Supabase keys below switches to real accounts automatically. Set
`NEXT_PUBLIC_DEMO_ACCOUNTS=0` to turn accounts off entirely instead.

What signing in does:

- **Saves your streak and history**: finished daily games are uploaded, and
  games played on another device come back down, so streaks follow you.
  Archive games stay local and don't count toward streaks or leaderboards.
- **Ways to sign in**: email + password (with "Forgot password?"), a magic
  link ("Email me a sign-in link instead"), and optionally Google. All three
  land in the same account if the email matches.
- **Friends**: everyone gets a username (`@wilson`, public, lowercase letters,
  numbers and underscores), a 6-letter friend code and an invite link
  (`/friends?add=CODE`). Friends can be added by either. Emails are never shown.
- **Leaderboards**: today's scores, this week's total and current streaks for
  you and your friends.

The game works without a backend: scores, streaks and badges live in each
player's browser. Supabase adds sign-in (password, magic link, Google), usernames, friend codes, a
friends leaderboard and problem reports.

1. **Create a project** at <https://supabase.com> (the free tier is plenty).
2. **Create the tables**: open *SQL Editor → New query*, paste
   `supabase/migrations/0001_init.sql`, and run it. Then do the same with
   `supabase/migrations/0002_grants.sql` (permissions for the app) and
   `supabase/migrations/0003_usernames.sql` (usernames; gives existing accounts
   one based on their email) and `supabase/migrations/0004_account_admin_logging.sql`
   (account deletion, admin role, usage stats, error logging) and
   `supabase/migrations/0005_event_details.sql` (event timestamps, linking
   events to accounts), `supabase/migrations/0006_admin_metrics.sql`
   (the /admin Metrics tab) and `supabase/migrations/0007_visitor_counts.sql`
   (better visitor counts). Run each file once, in order. Then make yourself an admin:

   ```sql
   update public.profiles set is_admin = true where username = 'your_username';
   ```
3. **Configure auth**: *Authentication → URL Configuration*
   - Site URL: your site, e.g. `https://pinpointtoronto.ca`
   - Redirect URLs: add `http://localhost:3000/**` and `https://<your-site>/**`
     (sign-in links return to `/friends`, password resets to `/reset-password`)
   - *Authentication → Sign In / Providers → Email*: keep it enabled.
     - **Confirm email**: on for real use (new accounts must click a link before
       signing in). While testing with the built-in sender you can turn it off,
       since that sender only reaches your Supabase team, 2 emails an hour.
     - **Minimum password length**: set to 8 to match the app.
   - For real use, set up custom SMTP (see "Email" below).
4. **Add the keys**: *Project Settings → API*. Put them in `.env.local`
   (and in your host's environment variables when you deploy):

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

   The anon key is safe to expose; row-level security limits each player to their
   own data and their friends' names and scores.
5. Restart `npm run dev`. The Friends page now offers sign-in.

## What's stored

| Table         | Contents                                                  | Who can read          |
| ------------- | --------------------------------------------------------- | --------------------- |
| `profiles`    | username, display name, friend code, featured badge       | you and your friends  |
| `friendships` | pairs of user ids (both directions)                       | you                   |
| `scores`      | one row per player per day: total + per-round scores and guesses | you and your friends  |
| `reports`     | problem reports (message ≤ 400 chars, place, page)         | the sender; admins (/admin) |
| `events`      | usage events: name, small props, page, random browser id   | the player (own); admins |
| `client_errors` | error message, stack, page, browser                      | admins |

Scores are insert-only (no updates), so a day can't be replayed for a better
score. Scores are still submitted by the browser, so a determined player could
fake one; that's acceptable for a friends-only leaderboard.

## Admin page

`/admin` (also linked from Settings for admins) shows visitors, puzzle starts
and finishes, shares and sign-ups per day, open problem reports and client
errors, with "Mark resolved" buttons. Access is checked in the database
(`profiles.is_admin`), not just hidden in the UI.

## Usage stats and error logging

The game logs a small set of events (`src/lib/analytics.ts`) and uncaught
errors (`src/lib/errors.ts`, plus error boundaries in `src/app/error.tsx`,
`src/app/global-error.tsx` and around the map). Players can turn usage stats
off in Settings → Your data (browser Do Not Track / Global Privacy Control
signals don't change it). Every event has the browser time (`client_at`), the
server time (`created_at`), the browser's random `anon_id` and, when signed in,
`user_id`; signing in links that browser's earlier events to the account
(`0005_event_details.sql`). /admin → Events lists the latest raw events.

/admin → Metrics (`0006_admin_metrics.sql`, `admin_metrics(days)`) shows the
last 7 or 30 days at a glance: players (new and returning), daily puzzles
played and finished, completion rate, average score, visitors, sign-ups
(new accounts), shares and share-link opens, next-day and within-a-week return
rates, and a per-place difficulty table (average score, median and average
miss distance) from daily rounds. Archive games are left out of the daily
numbers.

Visitor counts (`0007_visitor_counts.sql`): every admin number leaves out
admin accounts and any browser that has ever been signed in as an admin, and
counts browsers that shared a visitor key as one. The visitor key (`vk` in an
event's props) comes from `/api/vk`: a daily-changing HMAC of the network
address and user agent with the `VISITOR_SALT` secret (set it in Vercel;
without it no key is added). Events are only logged on `NEXT_PUBLIC_SITE_URL`'s
host (not vercel.app or preview addresses) and never from bots or automated
browsers; each page view records the host and a browser label such as
"Safari · iPhone".

`npm run dev` with real Supabase keys doesn't send events or errors (so testing
doesn't skew the numbers); set `NEXT_PUBLIC_ANALYTICS_DEV=1` to try it. To add
Sentry later, install its SDK: `reportError()` already forwards to
`window.Sentry` when it exists.

## Account deletion and data export

Settings → Your data → *Download my data* gives a JSON file with everything the
server holds about the player plus what's saved in their browser. *Delete my
account* calls `delete_account()`, which deletes the auth user (profile,
friendships and scores go with it) and unlinks their reports and events.

## Email

Supabase's built-in sender only delivers to members of your Supabase
organization, 2 emails an hour, so it's for testing only. Before launch, connect
your own sender under *Authentication → Emails → SMTP Settings* (Resend's free
plan is 3,000 emails a month, 100 a day; it needs a domain you own). Then
customize the templates under *Authentication → Emails* ("Confirm signup",
"Magic link", "Reset password") so they say Pinpoint Toronto.

## Google sign-in (optional)

1. In Google Cloud Console, create an OAuth client (type *Web application*).
   Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
2. In Supabase, *Authentication → Sign In / Providers → Google*: enable it and
   paste the client ID and secret.
3. Set `NEXT_PUBLIC_AUTH_GOOGLE=1` in `.env.local` (and on your host) and
   restart. "Continue with Google" appears above the email form.

New Google accounts get a username from their email (changeable on the
Friends page) and their first name as display name.

## Usernames

Stored lowercase, 3-20 characters (`a-z`, `0-9`, `_`), unique. Chosen at
sign-up; accounts made by magic link or Google get one from their email
(`wilson`, then `wilson4821` if taken). Anyone can check whether a username is
free (the sign-up form does); looking someone up by username only works through
"add friend", which never returns their email.
