-- Usernames (public handles) and adding friends by username.
-- Run after 0001 and 0002 in the Supabase SQL editor. Safe to run once.
--
-- Sign-in stays email-based (password, magic link or Google). The username
-- is what friends see and can type to add you: "@wilson". It never reveals
-- anyone's email.

-- ── Column ────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists username text unique
  check (username ~ '^[a-z0-9_]{3,20}$');

-- A free username based on some text (an email's local part, a wanted name).
-- Internal: not callable through the API.
create or replace function public.suggest_username(seed text) returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  base text := left(regexp_replace(lower(coalesce(seed, '')), '[^a-z0-9_]', '', 'g'), 14);
  candidate text;
begin
  if char_length(base) < 3 then base := 'player'; end if;
  candidate := base;
  while exists (select 1 from profiles where username = candidate) loop
    candidate := base || floor(random() * 10000)::int;
  end loop;
  return candidate;
end $$;

-- Existing accounts get a username from their email.
do $$
declare r record;
begin
  for r in
    select p.id, u.email from public.profiles p join auth.users u on u.id = p.id where p.username is null
  loop
    update public.profiles set username = public.suggest_username(split_part(r.email, '@', 1)) where id = r.id;
  end loop;
end $$;

alter table public.profiles alter column username set not null;

-- ── New users ─────────────────────────────────────────────────────────
-- Uses the username chosen at sign-up when it's valid and free; otherwise
-- (magic link, Google) makes one from the email. Display name defaults to
-- the first name from Google, else the username.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  uname text;
begin
  if wanted ~ '^[a-z0-9_]{3,20}$' and not exists (select 1 from profiles where username = wanted) then
    uname := wanted;
  else
    uname := suggest_username(split_part(coalesce(new.email, ''), '@', 1));
  end if;
  insert into profiles (id, display_name, username)
  values (
    new.id,
    left(coalesce(nullif(split_part(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ' ', 1), ''), uname), 30),
    uname
  );
  return new;
end $$;

-- ── Is a username free? (sign-up form; usernames are public) ──────────
create or replace function public.username_available(name text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(name) ~ '^[a-z0-9_]{3,20}$'
     and not exists (select 1 from profiles where username = lower(name));
$$;

-- ── Add a friend by friend code or @username ──────────────────────────
create or replace function public.add_friend(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  q text := trim(code);
  other uuid;
begin
  if left(q, 1) <> '@' then
    select id into other from profiles where friend_code = upper(q);
  end if;
  if other is null then
    select id into other from profiles where username = lower(ltrim(q, '@'));
  end if;
  if other is null then raise exception 'friend not found'; end if;
  if other = auth.uid() then raise exception 'that is your own code'; end if;
  insert into friendships (user_id, friend_id) values (auth.uid(), other), (other, auth.uid())
    on conflict do nothing;
  return other;
end $$;

-- ── Privileges ────────────────────────────────────────────────────────
grant update (display_name, featured_badge, username) on public.profiles to authenticated;

revoke execute on function public.suggest_username(text) from public, anon, authenticated;
revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
revoke execute on function public.add_friend(text) from public, anon;
grant execute on function public.add_friend(text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
