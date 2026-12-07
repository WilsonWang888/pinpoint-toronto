-- Event timestamps and user ids. Run after 0004.
--
-- - client_at: when the event happened in the player's browser (created_at
--   is when the server received it; batches are sent every few seconds).
-- - Events logged before someone signs in are linked to their account when
--   they sign in on that browser (claim_events), so every event of a
--   signed-in player carries their user id. Signed-out players are
--   identified by anon_id.

alter table public.events add column if not exists client_at timestamptz;
alter table public.client_errors add column if not exists client_at timestamptz;
alter table public.client_errors add column if not exists anon_id text check (char_length(anon_id) <= 64);
create index if not exists events_user_idx on public.events (user_id);
create index if not exists events_anon_idx on public.events (anon_id);

-- Link this browser's earlier anonymous events (and errors) to the signed-in account.
create or replace function public.claim_events(anon text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or char_length(coalesce(anon, '')) < 8 then return 0; end if;
  update events set user_id = auth.uid() where anon_id = anon and user_id is null;
  get diagnostics n = row_count;
  update client_errors set user_id = auth.uid() where anon_id = anon and user_id is null;
  return n;
end $$;

-- Latest raw events for /admin, with usernames.
create or replace function public.admin_recent_events(max_rows int default 100)
returns table (created_at timestamptz, client_at timestamptz, user_id uuid, username text, anon_id text, name text, props jsonb, path text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    select e.created_at, e.client_at, e.user_id, p.username, e.anon_id, e.name, e.props, e.path
    from events e left join profiles p on p.id = e.user_id
    order by e.created_at desc, e.id desc
    limit least(greatest(max_rows, 1), 500);
end $$;

revoke execute on function public.claim_events(text) from public, anon;
revoke execute on function public.admin_recent_events(int) from public, anon;
grant execute on function public.claim_events(text) to authenticated;
grant execute on function public.admin_recent_events(int) to authenticated;

-- ── Drop-off ──────────────────────────────────────────────────────────
-- Daily-puzzle funnel per player-day (player = account, else browser id):
-- visited → opened the puzzle → finished round 1 … 5 → shared.
-- Archive games are left out.
create or replace function public.admin_funnel(days int default 14)
returns table (step int, label text, players bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    with ev as (
      select coalesce(e.user_id::text, e.anon_id) as who, (e.created_at at time zone 'America/Toronto')::date as d, e.name, e.props
      from events e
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

-- Where people leave mid-puzzle: the round on screen when they closed or
-- switched away from the tab, and how long they'd been on it.
create or replace function public.admin_leaves(days int default 14)
returns table (round int, leaves bigint, players bigint, avg_seconds numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    select (e.props ->> 'round')::int, count(*)::bigint, count(distinct coalesce(e.user_id::text, e.anon_id))::bigint,
           round(avg((e.props ->> 'seconds_on_round')::numeric), 0)
    from events e
    where e.name = 'puzzle_leave'
      and e.created_at >= now() - make_interval(days => least(greatest(days, 1), 90))
      and coalesce(e.props ->> 'archive', 'false') <> 'true'
    group by 1
    order by 1;
end $$;

revoke execute on function public.admin_funnel(int) from public, anon;
revoke execute on function public.admin_leaves(int) from public, anon;
grant execute on function public.admin_funnel(int) to authenticated;
grant execute on function public.admin_leaves(int) to authenticated;

-- ── Share links ───────────────────────────────────────────────────────
-- Shared results and invite links carry ?via=<share id>. The sharer logs
-- `share` / `invite_copy` with that id; whoever opens the link logs
-- `share_open` (first_visit = had never been to the site), and their later
-- puzzle_start / puzzle_complete / sign_up carry `via` too. Opens by the
-- sharer's own browser are ignored.
create or replace function public.admin_shares(days int default 14) returns json
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => least(greatest(days, 1), 90));
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return (
    with s as (
      select e.props ->> 'share_id' as sid, e.name, e.user_id as sharer_user, e.anon_id as sharer_anon
      from events e where e.name in ('share', 'invite_copy') and e.created_at >= since and e.props ? 'share_id'
    ),
    o as (
      select distinct on (e.props ->> 'share_id', e.anon_id)
        e.props ->> 'share_id' as sid, e.anon_id, coalesce((e.props ->> 'first_visit')::boolean, false) as fv
      from events e where e.name = 'share_open' and e.created_at >= since
      order by e.props ->> 'share_id', e.anon_id, e.created_at
    ),
    opens as (select o.* from o join s on s.sid = o.sid where o.anon_id <> s.sharer_anon),
    after as (
      select distinct e.props ->> 'via' as sid, e.anon_id, e.name
      from events e where e.name in ('puzzle_start', 'puzzle_complete', 'sign_up') and e.props ? 'via' and e.created_at >= since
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

revoke execute on function public.admin_shares(int) from public, anon;
grant execute on function public.admin_shares(int) to authenticated;
