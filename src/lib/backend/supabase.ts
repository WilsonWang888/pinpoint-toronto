import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { MAX_DAILY_SCORE } from "../config";
import { puzzleNumberFor } from "../daily";
import type { Backend, Profile, RemoteDay, Session } from "./types";

/** Real accounts on Supabase. Schema: supabase/migrations/. */
export function supabaseBackend(url: string, anonKey: string): Backend {
  let client: SupabaseClient | null = null;
  const sb = () => (client ??= createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true } }));
  const toSession = (u: { id: string; email?: string } | null | undefined): Session | null =>
    u ? { userId: u.id, email: u.email ?? "" } : null;
  const me = async () => (await sb().auth.getUser()).data.user?.id ?? null;

  return {
    mode: "supabase",
    async getSession() {
      return toSession((await sb().auth.getSession()).data.session?.user);
    },
    onAuthChange(cb) {
      const { data } = sb().auth.onAuthStateChange((_e, s) => cb(toSession(s?.user)));
      return () => data.subscription.unsubscribe();
    },
    async sendMagicLink(email) {
      const { error } = await sb().auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/friends${window.location.search}` },
      });
      return error?.message ?? null;
    },
    async signOut() {
      await sb().auth.signOut();
    },

    async getProfile() {
      const id = await me();
      if (!id) return null;
      const { data } = await sb().from("profiles").select("id, display_name, friend_code, featured_badge").eq("id", id).single();
      return (data as Profile) ?? null;
    },
    async updateProfile(patch) {
      const id = await me();
      if (id) await sb().from("profiles").update(patch).eq("id", id);
    },

    async downloadDays() {
      const id = await me();
      if (!id) return [];
      const { data } = await sb().from("scores").select("date_key, total, results").eq("user_id", id);
      return (data ?? []).map((r) => ({ dateKey: r.date_key as string, total: r.total as number, results: r.results as RemoteDay["results"] }));
    },
    async uploadDays(days) {
      const id = await me();
      if (!id || !days.length) return;
      await sb()
        .from("scores")
        .upsert(
          days.map((d) => ({
            user_id: id,
            date_key: d.dateKey,
            puzzle_number: puzzleNumberFor(d.dateKey),
            total: Math.min(MAX_DAILY_SCORE, Math.max(0, d.total)),
            results: d.results,
          })),
          { onConflict: "user_id,date_key", ignoreDuplicates: true },
        );
    },

    async friendIds() {
      const id = await me();
      if (!id) return [];
      const { data } = await sb().from("friendships").select("friend_id").eq("user_id", id);
      return (data ?? []).map((f) => f.friend_id as string);
    },
    async profiles(ids) {
      if (!ids.length) return [];
      const { data } = await sb().from("profiles").select("id, display_name, friend_code, featured_badge").in("id", ids);
      return (data as Profile[]) ?? [];
    },
    async scores(ids, fromKey, toKey) {
      if (!ids.length) return [];
      const { data } = await sb()
        .from("scores")
        .select("user_id, date_key, total")
        .in("user_id", ids)
        .gte("date_key", fromKey)
        .lte("date_key", toKey);
      return (data ?? []).map((s) => ({ userId: s.user_id as string, dateKey: s.date_key as string, total: s.total as number }));
    },
    async addFriend(code) {
      const { error } = await sb().rpc("add_friend", { code: code.trim().toUpperCase() });
      if (!error) return null;
      if (/not found/i.test(error.message)) return "No one has that friend code.";
      if (/own code/i.test(error.message)) return "That's your own code!";
      return error.message;
    },
    async removeFriend(friend) {
      await sb().rpc("remove_friend", { friend });
    },

    async submitReport(r) {
      if (!r.message) return false;
      const { error } = await sb().from("reports").insert({ place_id: r.placeId ?? null, message: r.message.slice(0, 400), page: r.page });
      return !error;
    },
  };
}
