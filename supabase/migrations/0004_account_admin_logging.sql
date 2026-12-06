-- Account deletion & data export, an admin role, engagement logging and
-- client error logging. Run after 0001-0003 in the Supabase SQL editor.
--
-- Make yourself an admin afterwards (one time):
--   update public.profiles set is_admin = true where username = 'your_username';

-- ── Admins ────────────────────────────────────────────────────────────
-- Players can't change this: profiles only grants update on display_name,
-- featured_badge and username.
alter table public.profiles add column if not exists is_admin boolean not null default false;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

-- ── Problem reports: you can read your own; admins read and resolve all ─
create policy "read own reports, admins read all" on public.reports
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "admins resolve reports" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.reports to authenticated;
grant update (resolved) on public.reports to authenticated;

-- ── Engagement events ─────────────────────────────────────────────────
-- anon_id is a random id kept in the browser (not tied to a person unless
-- they're signed in). Event names are listed in src/lib/analytics.ts.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users on delete set null,
  anon_id text not null check (char_length(anon_id) between 8 and 64),
  name text not null check (name ~ '^[a-z_]{2,32}$'),
  props jsonb not null default '{}' check (pg_column_size(props) < 2000),
  path text check (char_length(path) <= 200)
);
create index if not exists events_created_idx on public.events (created_at);
alter table public.events enable row level security;

create policy "anyone can log events" on public.events
  for insert to anon, authenticated with check (user_id is null or user_id = auth.uid());
create policy "read own events, admins read all" on public.events
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
grant insert on public.events to anon, authenticated;
grant select on public.events to authenticated;

-- ── Client errors ─────────────────────────────────────────────────────
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users on delete set null,
  message text not null check (char_length(message) between 1 and 500),
  stack text check (char_length(stack) <= 4000),
  path text check (char_length(path) <= 200),
  user_agent text check (char_length(user_agent) <= 300),
  source text check (char_length(source) <= 40),
  resolved boolean not null default false
);
create index if not exists client_errors_created_idx on public.client_errors (created_at);
alter table public.client_errors enable row level security;

create policy "anyone can log errors" on public.client_errors
  for insert to anon, authenticated with check (user_id is null or user_id = auth.uid());
create policy "admins read errors" on public.client_errors
  for select to authenticated using (public.is_admin());
create policy "admins resolve errors" on public.client_errors
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert on public.client_errors to anon, authenticated;
grant select, update (resolved) on public.client_errors to authenticated;

-- ── Admin dashboard queries ───────────────────────────────────────────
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
    'visitors_7d', (select count(distinct anon_id) from events where created_at >= now() - interval '7 days')
  );
end $$;

-- Events per day (Toronto time) and name, with distinct visitors.
create or replace function public.admin_engagement(days int default 14)
returns table (d date, event text, n bigint, visitors bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admins only'; end if;
  return query
    select (e.created_at at time zone 'America/Toronto')::date, e.name, count(*)::bigint, count(distinct e.anon_id)::bigint
    from events e
    where e.created_at >= now() - make_interval(days => least(greatest(days, 1), 90))
    group by 1, 2
    order by 1 desc, 2;
end $$;

-- ── Delete my account ─────────────────────────────────────────────────
-- Removes the sign-in, profile, friendships and scores (cascade). Problem
-- reports, events and errors are kept but no longer linked to you.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  update reports set user_id = null where user_id = me;
  delete from auth.users where id = me;
end $$;

-- ── Function privileges ───────────────────────────────────────────────
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.admin_overview() from public, anon;
revoke execute on function public.admin_engagement(int) from public, anon;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_engagement(int) to authenticated;
grant execute on function public.delete_account() to authenticated;
