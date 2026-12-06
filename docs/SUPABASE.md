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
- **Friends**: everyone gets a 6-letter friend code and an invite link
  (`/friends?add=CODE`).
- **Leaderboards**: today's scores, this week's total and current streaks for
  you and your friends.

The game works without a backend: scores, streaks and badges live in each
player's browser. Supabase adds sign-in (email magic links), friend codes, a
friends leaderboard and problem reports.

1. **Create a project** at <https://supabase.com> (the free tier is plenty).
2. **Create the tables**: open *SQL Editor → New query*, paste
   `supabase/migrations/0001_init.sql`, and run it. Then do the same with
   `supabase/migrations/0002_grants.sql` (permissions for the app).
3. **Configure auth**: *Authentication → URL Configuration*
   - Site URL: your site, e.g. `https://pinpointtoronto.ca`
   - Redirect URLs: add `http://localhost:3000/friends` and `https://<your-site>/friends`
   - *Authentication → Providers → Email*: keep "Magic link" on. For real use, set up
     custom SMTP (the built-in sender is rate-limited).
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
| `profiles`    | display name, friend code, featured badge                 | you and your friends  |
| `friendships` | pairs of user ids (both directions)                       | you                   |
| `scores`      | one row per player per day: total + per-round scores and guesses | you and your friends  |
| `reports`     | problem reports (message ≤ 400 chars, place, page)         | nobody via the API; read them in the dashboard |

Scores are insert-only (no updates), so a day can't be replayed for a better
score. Scores are still submitted by the browser, so a determined player could
fake one; that's acceptable for a friends-only leaderboard.

## Reading reports

*Table Editor → reports*. Tick `resolved` when you've dealt with one.
