import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { MAX_DAILY_SCORE } from "../config";
import { puzzleNumberFor } from "../daily";
import type { AccountExport, AdminError, AdminOverview, AdminReport, Backend, EngagementRow, FunnelStep, LeaveRow, Profile, RecentEvent, RemoteDay, Session, ShareStats, AdminMetrics } from "./types";
import { friendlyAuthError, normalizeUsername, passwordProblem, usernameProblem } from "./validate";

const PROFILE_COLUMNS = "id, display_name, friend_code, featured_badge, username";
/** Before 0003_usernames.sql has been run. */
const OLD_PROFILE_COLUMNS = "id, display_name, friend_code, featured_badge";

type Result<T> = PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>;

/** Real accounts on Supabase. Schema: supabase/migrations/. */
export function supabaseBackend(url: string, anonKey: string): Backend {
  let client: SupabaseClient | null = null;
  const sb = () => (client ??= createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true } }));
  const toSession = (u: { id: string; email?: string } | null | undefined): Session | null =>
    u ? { userId: u.id, email: u.email ?? "" } : null;
  const origin = () => window.location.origin;
  let hasUsernames = true;
  /** Runs a profiles query, falling back to the old columns if usernames aren't migrated yet. */
  async function withProfileColumns<T>(run: (columns: string) => Result<T>): Promise<T | null> {
    let r = await run(hasUsernames ? PROFILE_COLUMNS : OLD_PROFILE_COLUMNS);
    if (hasUsernames && r.error && (r.error.code === "42703" || /username/.test(r.error.message))) {
      hasUsernames = false;
      r = await run(OLD_PROFILE_COLUMNS);
    }
    return r.data;
  }
  const withUsername = (p: Omit<Profile, "username"> & { username?: string | null }): Profile => ({ ...p, username: p.username ?? null });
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
        options: { emailRedirectTo: `${origin()}/friends${window.location.search}` },
      });
      return error ? friendlyAuthError(error.message) : null;
    },
    async signUpWithPassword(email, password, username) {
      const name = normalizeUsername(username);
      const problem = usernameProblem(name) ?? passwordProblem(password);
      if (problem) return { error: problem, needsConfirm: false };
      const { data, error } = await sb().auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username: name }, emailRedirectTo: `${origin()}/friends${window.location.search}` },
      });
      if (error) return { error: friendlyAuthError(error.message), needsConfirm: false };
      // With email confirmation on, Supabase answers an already-registered email
      // with a user that has no identities (so it doesn't reveal who has accounts).
      if (data.user && data.user.identities?.length === 0)
        return { error: friendlyAuthError("already registered"), needsConfirm: false };
      return { error: null, needsConfirm: !data.session };
    },
    async signInWithPassword(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      return error ? friendlyAuthError(error.message) : null;
    },
    async sendPasswordReset(email) {
      const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${origin()}/reset-password` });
      return error ? friendlyAuthError(error.message) : null;
    },
    async updatePassword(password) {
      const problem = passwordProblem(password);
      if (problem) return problem;
      const { error } = await sb().auth.updateUser({ password });
      return error ? friendlyAuthError(error.message) : null;
    },
    async signInWithGoogle() {
      const { error } = await sb().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${origin()}/friends${window.location.search}` },
      });
      return error ? friendlyAuthError(error.message) : null;
    },
    async usernameAvailable(name) {
      const { data, error } = await sb().rpc("username_available", { name: normalizeUsername(name) });
      return !error && data === true;
    },
    async signOut() {
      await sb().auth.signOut();
    },

    async getProfile() {
      const id = await me();
      if (!id) return null;
      const data = await withProfileColumns((c) => sb().from("profiles").select(c).eq("id", id).single<Profile>());
      return data ? withUsername(data) : null;
    },
    async updateProfile(patch) {
      const id = await me();
      if (!id) return "Sign in first.";
      if (patch.username !== undefined) {
        patch = { ...patch, username: normalizeUsername(patch.username ?? "") };
        const problem = usernameProblem(patch.username!);
        if (problem) return problem;
      }
      const { error } = await sb().from("profiles").update(patch).eq("id", id);
      if (!error) return null;
      if (error.code === "23505") return "That username is taken.";
      return error.message;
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
      const data = await withProfileColumns((c) => sb().from("profiles").select(c).in("id", ids).returns<Profile[]>());
      return (data ?? []).map(withUsername);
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
      const { error } = await sb().rpc("add_friend", { code: code.trim() });
      if (!error) return null;
      if (/not found/i.test(error.message)) return "No one has that friend code or username.";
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

    async deleteAccount() {
      const { error } = await sb().rpc("delete_account");
      if (error) return error.message;
      // The session's user no longer exists; clear it locally.
      await sb().auth.signOut({ scope: "local" });
      return null;
    },
    async exportAccount() {
      const session = (await sb().auth.getSession()).data.session;
      if (!session) return null;
      const id = session.user.id;
      const friendIds = await this.friendIds();
      const [profile, friends, scores, reports, events] = await Promise.all([
        this.getProfile(),
        this.profiles(friendIds),
        sb().from("scores").select("date_key, puzzle_number, total, results, created_at").eq("user_id", id).order("date_key"),
        sb().from("reports").select("created_at, place_id, page, message").eq("user_id", id),
        sb().from("events").select("created_at, client_at, name, props, path").eq("user_id", id).order("created_at").limit(5000),
      ]);
      return {
        email: session.user.email ?? "",
        profile,
        friends: friends.map((f) => ({ display_name: f.display_name, username: f.username })),
        scores: (scores.data ?? []) as AccountExport["scores"],
        reports: (reports.data ?? []) as AccountExport["reports"],
        events: (events.data ?? []) as AccountExport["events"],
      };
    },

    async logEvents(events) {
      if (!events.length) return;
      // Plain fetch with keepalive so a batch sent while the tab closes still arrives.
      const session = (await sb().auth.getSession()).data.session;
      const token = session?.access_token ?? anonKey;
      const user_id = session?.user.id ?? null;
      await fetch(`${url}/rest/v1/events`, {
        method: "POST",
        keepalive: true,
        headers: { apikey: anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(events.map((e) => ({ ...e, user_id }))),
      }).catch(() => {});
    },
    async logError(e) {
      const user_id = (await sb().auth.getSession()).data.session?.user.id ?? null;
      await sb().from("client_errors").insert({ ...e, user_id });
    },
    async claimEvents(anonId) {
      await sb().rpc("claim_events", { anon: anonId });
    },

    async isAdmin() {
      if (!(await me())) return false;
      const { data, error } = await sb().rpc("is_admin");
      return !error && data === true;
    },
    async adminOverview() {
      const { data, error } = await sb().rpc("admin_overview");
      return error ? null : (data as AdminOverview);
    },
    async adminEngagement(days) {
      const { data, error } = await sb().rpc("admin_engagement", { days });
      return error ? [] : ((data ?? []) as EngagementRow[]).map((r) => ({ ...r, n: Number(r.n), visitors: Number(r.visitors) }));
    },
    async adminFunnel(days) {
      const { data, error } = await sb().rpc("admin_funnel", { days });
      return error ? [] : ((data ?? []) as FunnelStep[]).map((r) => ({ ...r, players: Number(r.players) }));
    },
    async adminLeaves(days) {
      const { data, error } = await sb().rpc("admin_leaves", { days });
      return error
        ? []
        : ((data ?? []) as LeaveRow[]).map((r) => ({ ...r, leaves: Number(r.leaves), players: Number(r.players), avg_seconds: r.avg_seconds === null ? null : Number(r.avg_seconds) }));
    },
    async adminShares(days) {
      const { data, error } = await sb().rpc("admin_shares", { days });
      return error ? null : (data as ShareStats);
    },
    async adminMetrics(days) {
      const { data, error } = await sb().rpc("admin_metrics", { days });
      return error || !data ? null : (data as AdminMetrics);
    },
    async adminRecentEvents(limit) {
      const { data, error } = await sb().rpc("admin_recent_events", { max_rows: limit });
      return error ? [] : ((data ?? []) as RecentEvent[]);
    },
    async adminReports() {
      const { data } = await sb()
        .from("reports")
        .select("id, created_at, place_id, page, message, resolved")
        .order("resolved")
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as AdminReport[];
    },
    async setReportResolved(id, resolved) {
      await sb().from("reports").update({ resolved }).eq("id", id);
    },
    async adminErrors() {
      const { data } = await sb()
        .from("client_errors")
        .select("id, created_at, message, stack, path, user_agent, source, resolved")
        .order("resolved")
        .order("created_at", { ascending: false })
        .limit(200);
      return (data ?? []) as AdminError[];
    },
    async setErrorResolved(id, resolved) {
      await sb().from("client_errors").update({ resolved }).eq("id", id);
    },
  };
}
