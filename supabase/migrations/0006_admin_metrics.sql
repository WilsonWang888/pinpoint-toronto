-- Admin metrics: the numbers that matter at a glance, for /admin → Metrics.
-- Run after 0005.
--
-- A player is an account, or a browser (anon_id) for signed-out players.
-- Days are Toronto calendar days. Archive games are left out of the daily
-- numbers. "Played" means started a puzzle (daily or archive).
--
-- admin_metrics(days) covers the last `days` days including today:
--   totals   visitors, players, new players, plays, completions, completion
--            rate, average score, sign-ups, shares, share-link opens
--   daily    the same per day (oldest first)
--   returns  next-day return: of players who played on day d, how many played
--            again on d + 1 (cohort days are the `days` days before today);
--            next-week return: played again within d + 1 … d + 7 (cohort days
--            are the `days` days ending a week ago, so every cohort has a full
--            week to come back)
--   places   per-place difficulty from daily rounds: rounds played, average
--            score, median and average distance, hardest first
create or replace function public.admin_metrics(days int default 7) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  n int := least(greatest(days, 1), 90);
  today date := (now() at time zone 'America/Toronto')::date;
  first_day date := today - (n - 1);
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return (
    with ev as (
      select coalesce(e.user_id::text, e.anon_id) as who,
             (e.created_at at time zone 'America/Toronto')::date as d,
             e.name, e.props, e.anon_id,
             coalesce(e.props ->> 'archive', 'false') = 'true' as archive
      from events e
      where e.created_at >= (first_day - 7 - n)::timestamp at time zone 'America/Toronto'
        and e.name in ('page_view', 'puzzle_start', 'puzzle_complete', 'round_complete', 'share', 'share_open')
    ),
    win as (select * from ev where d >= first_day),
    -- One row per player-day of daily-puzzle activity.
    plays as (select distinct who, d from win where name = 'puzzle_start' and not archive),
    done as (
      select who, d, max((props ->> 'total')::int) as total
      from win where name = 'puzzle_complete' and not archive and props ? 'total'
      group by 1, 2
    ),
    visits as (select distinct who, d from win where name = 'page_view'),
    shares as (select d from win where name = 'share'),
    opens as (select distinct props ->> 'share_id' as sid, anon_id, d from win where name = 'share_open' and props ? 'share_id'),
    signups as (
      select (p.created_at at time zone 'America/Toronto')::date as d
      from profiles p where (p.created_at at time zone 'America/Toronto')::date >= first_day
    ),
    -- First day each player ever started a puzzle (for "new players").
    firsts as (
      select coalesce(e.user_id::text, e.anon_id) as who, min((e.created_at at time zone 'America/Toronto')::date) as d
      from events e where e.name = 'puzzle_start' group by 1
    ),
    -- Retention looks at any puzzle started (daily or archive).
    active as (select distinct who, d from ev where name = 'puzzle_start'),
    nd as (
      select a.who, a.d, exists (select 1 from active b where b.who = a.who and b.d = a.d + 1) as back
      from active a where a.d between today - n and today - 1
    ),
    nw as (
      select a.who, a.d, exists (select 1 from active b where b.who = a.who and b.d between a.d + 1 and a.d + 7) as back
      from active a where a.d between today - 7 - (n - 1) and today - 7
    ),
    cal as (select generate_series(first_day, today, interval '1 day')::date as d),
    daily as (
      select c.d,
        (select count(*) from visits v where v.d = c.d) as visitors,
        (select count(*) from plays p where p.d = c.d) as players,
        (select count(*) from done x where x.d = c.d) as completions,
        (select round(avg(x.total), 1) from done x where x.d = c.d) as avg_score,
        (select count(*) from signups s where s.d = c.d) as sign_ups,
        (select count(*) from shares s where s.d = c.d) as shares,
        (select count(*) from opens o where o.d = c.d) as share_opens
      from cal c
    ),
    rounds as (
      select props ->> 'place' as place, props ->> 'category' as category,
             (props ->> 'score')::numeric as score, (props ->> 'distance_m')::numeric as dist
      from win where name = 'round_complete' and not archive and props ? 'place' and props ? 'score'
    ),
    places as (
      select place, max(category) as category, count(*) as rounds,
             round(avg(score), 1) as avg_score,
             round(percentile_cont(0.5) within group (order by dist)::numeric, 0) as median_m,
             round(avg(dist), 0) as avg_m
      from rounds group by place
    )
    select json_build_object(
      'days', n,
      'from', first_day,
      'to', today,
      'totals', json_build_object(
        'visitors', (select count(distinct who) from visits),
        'players', (select count(distinct who) from plays),
        'new_players', (select count(*) from firsts where d >= first_day),
        'plays', (select count(*) from plays),
        'completions', (select count(*) from done),
        'completion_rate', (select round(100.0 * count(x.who) / nullif(count(*), 0), 1) from plays p left join done x on x.who = p.who and x.d = p.d),
        'avg_score', (select round(avg(total), 1) from done),
        'sign_ups', (select count(*) from signups),
        'shares', (select count(*) from shares),
        'share_opens', (select count(*) from opens)
      ),
      'daily', coalesce((select json_agg(daily order by d) from daily), '[]'::json),
      'returns', json_build_object(
        'next_day', json_build_object(
          'players', (select count(*) from nd),
          'returned', (select count(*) from nd where back),
          'rate', (select round(100.0 * count(*) filter (where back) / nullif(count(*), 0), 1) from nd)),
        'next_week', json_build_object(
          'players', (select count(*) from nw),
          'returned', (select count(*) from nw where back),
          'rate', (select round(100.0 * count(*) filter (where back) / nullif(count(*), 0), 1) from nw))
      ),
      'places', coalesce((select json_agg(places order by avg_score, rounds desc) from places), '[]'::json)
    )
  );
end $$;

revoke execute on function public.admin_metrics(int) from public, anon;
grant execute on function public.admin_metrics(int) to authenticated;
