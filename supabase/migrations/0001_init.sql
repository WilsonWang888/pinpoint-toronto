-- Pinpoint Toronto: accounts, friends leaderboards, problem reports.
-- Run in the Supabase SQL editor (or `supabase db push`).

-- ── Profiles ──────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 30),
  friend_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  featured_badge text,
  created_at timestamptz not null default now()
);

-- Create a profile automatically for each new user.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(split_part(new.email, '@', 1), ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Friendships (stored in both directions) ───────────────────────────
create table public.friendships (
  user_id uuid not null references public.profiles on delete cascade,
  friend_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_id = auth.uid() and friend_id = other);
$$;

create function public.add_friend(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  select id into other from profiles where friend_code = upper(code);
  if other is null then raise exception 'friend code not found'; end if;
  if other = auth.uid() then raise exception 'that is your own code'; end if;
  insert into friendships (user_id, friend_id) values (auth.uid(), other), (other, auth.uid())
    on conflict do nothing;
  return other;
end $$;

create function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships
  where (user_id = auth.uid() and friend_id = friend) or (user_id = friend and friend_id = auth.uid());
$$;

-- ── Scores ────────────────────────────────────────────────────────────
create table public.scores (
  user_id uuid not null references public.profiles on delete cascade,
  date_key date not null,
  puzzle_number int not null,
  total int not null check (total between 0 and 500),
  results jsonb not null default '[]',
  created_at timestamptz not null default now(),
  primary key (user_id, date_key)
);
create index scores_date_idx on public.scores (date_key);

-- ── Reports ───────────────────────────────────────────────────────────
create table public.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  place_id text,
  page text,
  message text not null check (char_length(message) between 1 and 400),
  resolved boolean not null default false
);

-- ── Row-level security ────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.scores enable row level security;
alter table public.reports enable row level security;

create policy "read own and friends' profiles" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_friend(id));
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "read own friendships" on public.friendships
  for select to authenticated using (user_id = auth.uid());

create policy "read own and friends' scores" on public.scores
  for select to authenticated using (user_id = auth.uid() or public.is_friend(user_id));
-- One score per day; no updates, so a day can't be replayed for a better score.
create policy "insert own scores" on public.scores
  for insert to authenticated with check (user_id = auth.uid());

create policy "anyone can report" on public.reports
  for insert to anon, authenticated with check (user_id is null or user_id = auth.uid());

grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
