-- Table and function privileges for the API roles.
-- Newer Supabase projects don't grant these to `anon` / `authenticated`
-- automatically, so without this every request fails with
-- "permission denied for table …". Row-level security (0001) still decides
-- which rows each player can see; these grants only open the doors.

grant usage on schema public to anon, authenticated;

-- Signed-in players: read profiles (RLS: own + friends), edit only their
-- own name and featured badge (never their id or friend code).
grant select on public.profiles to authenticated;
grant update (display_name, featured_badge) on public.profiles to authenticated;

grant select on public.friendships to authenticated;
grant select, insert on public.scores to authenticated;

-- Anyone can send a problem report (insert only, never read).
grant insert on public.reports to anon, authenticated;

-- Functions are executable by everyone by default; limit them to signed-in players.
revoke execute on function public.add_friend(text) from public, anon;
revoke execute on function public.remove_friend(uuid) from public, anon;
revoke execute on function public.is_friend(uuid) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.is_friend(uuid) to authenticated;
