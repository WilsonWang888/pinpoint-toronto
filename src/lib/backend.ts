"use client";

/**
 * Optional Supabase backend: accounts, friends leaderboards and problem
 * reports. Everything here is a no-op (or returns empty data) when
 * NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY aren't set, so the
 * game runs fine without it. Schema: supabase/migrations/.
 */
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { MAX_DAILY_SCORE } from "./config";
import { puzzleNumberFor } from "./daily";
import type { DayRecord, SavedState } from "./storage";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const backendConfigured = Boolean(URL && ANON);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!backendConfigured) return null;
  client ??= createClient(URL!, ANON!, { auth: { persistSession: true, detectSessionInUrl: true } });
  return client;
}

export interface Profile {
  id: string;
  display_name: string;
  friend_code: string;
  featured_badge: string | null;
}

export interface LeaderboardRow {
  userId: string;
  name: string;
  badge: string | null;
  total: number | null;
  isMe: boolean;
}

/** Current session; undefined while loading, null when signed out. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(backendConfigured ? undefined : null);
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export async function signInWithEmail(email: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Accounts aren't set up on this site yet.";
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/friends` },
  });
  return error?.message ?? null;
}

export async function signOut() {
  await supabase()?.auth.signOut();
}

export async function getProfile(): Promise<Profile | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const { data } = await sb.from("profiles").select("id, display_name, friend_code, featured_badge").eq("id", u.user.id).single();
  return (data as Profile) ?? null;
}

export async function updateProfile(patch: Partial<Pick<Profile, "display_name" | "featured_badge">>) {
  const sb = supabase();
  const { data: u } = (await sb?.auth.getUser()) ?? { data: { user: null } };
  if (!sb || !u.user) return;
  await sb.from("profiles").update(patch).eq("id", u.user.id);
}

function scoreRow(userId: string, d: DayRecord) {
  return {
    user_id: userId,
    date_key: d.dateKey,
    puzzle_number: puzzleNumberFor(d.dateKey),
    total: Math.min(MAX_DAILY_SCORE, Math.max(0, d.total)),
    results: d.results.map((r) => ({ placeId: r.placeId, score: r.score, distanceM: Math.round(r.distanceM) })),
  };
}

/** Uploads a finished day if signed in. Never throws. */
export async function syncDay(d: DayRecord | undefined) {
  try {
    const sb = supabase();
    if (!sb || !d?.completed) return;
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return;
    await sb.from("scores").upsert(scoreRow(u.user.id, d), { onConflict: "user_id,date_key", ignoreDuplicates: true });
  } catch {
    /* offline or not configured */
  }
}

/** Uploads all finished days from this browser (after signing in). */
export async function syncAll(state: SavedState) {
  try {
    const sb = supabase();
    if (!sb) return;
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return;
    const rows = Object.values(state.days).filter((d) => d.completed).map((d) => scoreRow(u.user!.id, d));
    if (rows.length) await sb.from("scores").upsert(rows, { onConflict: "user_id,date_key", ignoreDuplicates: true });
  } catch {
    /* ignore */
  }
}

export async function addFriend(code: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "Not configured";
  const { error } = await sb.rpc("add_friend", { code: code.trim().toUpperCase() });
  if (!error) return null;
  return /not found/i.test(error.message) ? "No one has that friend code." : error.message;
}

export async function removeFriend(friendId: string) {
  await supabase()?.rpc("remove_friend", { friend: friendId });
}

/** You and your friends, with their totals for the given day (null = not played). */
export async function leaderboard(dateKey: string): Promise<LeaderboardRow[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return [];
  const me = u.user.id;
  const { data: friends } = await sb.from("friendships").select("friend_id").eq("user_id", me);
  const ids = [me, ...(friends ?? []).map((f) => f.friend_id as string)];
  const [{ data: profiles }, { data: scores }] = await Promise.all([
    sb.from("profiles").select("id, display_name, featured_badge").in("id", ids),
    sb.from("scores").select("user_id, total").eq("date_key", dateKey).in("user_id", ids),
  ]);
  const totals = new Map((scores ?? []).map((s) => [s.user_id as string, s.total as number]));
  return (profiles ?? [])
    .map((p) => ({
      userId: p.id as string,
      name: (p.display_name as string) || "Anonymous",
      badge: (p.featured_badge as string) ?? null,
      total: totals.get(p.id as string) ?? null,
      isMe: p.id === me,
    }))
    .sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || a.name.localeCompare(b.name));
}

export async function submitReport(r: { placeId?: string; message: string; page: string }): Promise<boolean> {
  const sb = supabase();
  if (!sb || !r.message) return false;
  const { error } = await sb.from("reports").insert({ place_id: r.placeId ?? null, message: r.message.slice(0, 400), page: r.page });
  return !error;
}
