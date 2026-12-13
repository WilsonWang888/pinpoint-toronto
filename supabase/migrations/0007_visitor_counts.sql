-- Better visitor counts. Run after 0006.
--
-- 1. Admins are left out of the admin stats: events from an admin account,
--    and from any browser that has ever been signed in as an admin.
-- 2. Each event may carry props.vk, today's visitor key (see
--    src/app/api/vk/route.ts): a daily-changing code derived on the server
--    from the network address and browser, with a secret. Browser ids
--    (anon_id) that shared a visitor key are counted as one visitor, so
--    private tabs and in-app browsers on the same network and device don't
--    each count separately. IP addresses are never stored.
--
-- events_counted is events minus admins, with `who`: the account, else the
-- earliest browser id that shared a visitor key with this one, else the
-- browser id. The admin functions below read it instead of events.

create or replace view public.events_counted with (security_invoker = true) as
with admins as (select id from public.profiles where is_admin),
internal as (select distinct e.anon_id from public.events e join admins a on a.id = e.user_id),
keys as (select distinct anon_id, props ->> 'vk' as vk from public.events where props ? 'vk'),
canon as (
  select k.anon_id, min(j.anon_id) as canon
  from keys k join keys j on j.vk = k.vk
  group by k.anon_id
)
select e.*, coalesce(e.user_id::text, c.canon, e.anon_id) as who
from public.events e
left join canon c on c.anon_id = e.anon_id
where not exists (select 1 from internal i where i.anon_id = e.anon_id)
  and (e.user_id is null or not exists (select 1 from admins a where a.id = e.user_id));

-- Only the admin functions (security definer) read it; it isn't exposed to the API.
revoke all on public.events_counted from public, anon, authenticated;

create or replace function public.admin_overview() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return json_build_object(
    'accounts', (select count(*) from profiles),
    'accounts_7d', (select count(*) from profiles where created_at >= now() - interval '7 days'),
    'scores_today', (select count(*) from scores where date_key = (now() at time zone 'America/Toronto')::date),
    'open_reports', (select count(*) from reports where not resolved),
    'errors_24h', (select count(*) from client_errors where created_at >= now() - interval '24 hours'),
    'visitors_7d', (select count(distinct who) from events_counted where created_at >= now() - interval '7 days')
  );
end $$;

create or replace function public.admin_engagement(days int default 14)
returns table (d date, event text, n bigint, visitors bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    select (e.created_at at time zone 'America/Toronto')::date, e.name, count(*)::bigint, count(distinct e.who)::bigint
    from events_counted e
    where e.created_at >= now() - make_interval(days => least(greatest(days, 1), 90))
    group by 1, 2
    order by 1 desc, 2;
end $$;

create or replace function public.admin_funnel(days int default 14)
returns table (step int, label text, players bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    with ev as (
      select e.who as who, (e.created_at at time zone 'America/Toronto')::date as d, e.name, e.props
      from events_counted e
      where e.created_at >= now() - make_interval(days => least(greatest(days, 1), 90))
        and coalesce(e.props ->> 'archive', 'false') <> 'true'
    ),
    visits as (select distinct who, d from ev where name = 'page_view'),
    views as (select distinct who, d from ev where name = 'puzzle_view'),
    rounds as (select who, d, max((props ->> 'round')::int) as r from ev where name = 'round_complete' group by 1, 2),
    shares as (select distinct who, d from ev where name = 'share')
    select 0, 'Visited the site', (select count(*) from visits)
    union all select 1, 'Opened the puzzle', (select count(*) from views)
    union all select 1 + g, 'Finished round ' || g, (select count(*) from rounds where r >= g) from generate_series(1, 5) g
    union all select 7, 'Shared their result', (select count(*) from shares)
    order by 1;
end $$;

create or replace function public.admin_leaves(days int default 14)
returns table (round int, leaves bigint, players bigint, avg_seconds numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    select (e.props ->> 'round')::int, count(*)::bigint, count(distinct e.who)::bigint,
           round(avg((e.props ->> 'seconds_on_round')::numeric), 0)
    from events_counted e
    where e.name = 'puzzle_leave'
      and e.created_at >= now() - make_interval(days => least(greatest(days, 1), 90))
      and coalesce(e.props ->> 'archive', 'false') <> 'true'
    group by 1
    order by 1;
end $$;

create or replace function public.admin_shares(days int default 14) returns json
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => least(greatest(days, 1), 90));
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return (
    with s as (
      select e.props ->> 'share_id' as sid, e.name, e.user_id as sharer_user, e.anon_id as sharer_anon
      from events_counted e where e.name in ('share', 'invite_copy') and e.created_at >= since and e.props ? 'share_id'
    ),
    o as (
      select distinct on (e.props ->> 'share_id', e.anon_id)
        e.props ->> 'share_id' as sid, e.anon_id, coalesce((e.props ->> 'first_visit')::boolean, false) as fv
      from events_counted e where e.name = 'share_open' and e.created_at >= since
      order by e.props ->> 'share_id', e.anon_id, e.created_at
    ),
    opens as (select o.* from o join s on s.sid = o.sid where o.anon_id <> s.sharer_anon),
    after as (
      select distinct e.props ->> 'via' as sid, e.anon_id, e.name
      from events_counted e where e.name in ('puzzle_start', 'puzzle_complete', 'sign_up') and e.props ? 'via' and e.created_at >= since
    ),
    conv as (select a.* from after a join opens o on o.sid = a.sid and o.anon_id = a.anon_id),
    top as (
      select p.username, s.sharer_anon, count(distinct s.sid) as shares, count(distinct o.anon_id) as opens,
             count(distinct o.anon_id) filter (where o.fv) as new_visitors
      from s left join opens o on o.sid = s.sid left join profiles p on p.id = s.sharer_user
      group by 1, 2 order by 4 desc, 3 desc limit 20
    )
    select json_build_object(
      'shares', (select count(*) from s where name = 'share'),
      'invites', (select count(*) from s where name = 'invite_copy'),
      'opens', (select count(*) from opens),
      'new_visitors', (select count(*) from opens where fv),
      'played', (select count(*) from conv where name = 'puzzle_start'),
      'finished', (select count(*) from conv where name = 'puzzle_complete'),
      'signed_up', (select count(*) from conv where name = 'sign_up'),
      'top', coalesce((select json_agg(top) from top), '[]'::json)
    )
  );
end $$;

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
      select e.who as who,
             (e.created_at at time zone 'America/Toronto')::date as d,
             e.name, e.props, e.anon_id,
             coalesce(e.props ->> 'archive', 'false') = 'true' as archive
      from events_counted e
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
      select e.who as who, min((e.created_at at time zone 'America/Toronto')::date) as d
      from events_counted e where e.name = 'puzzle_start' group by 1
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

-- (Grants from earlier migrations still apply: replacing a function keeps them.)
