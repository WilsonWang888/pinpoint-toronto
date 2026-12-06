"use client";

/**
 * Accounts, saved streaks, friends and leaderboards.
 *
 * - With NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY set, this
 *   uses Supabase (see docs/SUPABASE.md).
 * - Otherwise it runs a demo backend in this browser (fake sign-in link,
 *   demo friends), unless NEXT_PUBLIC_DEMO_ACCOUNTS=0 turns accounts off.
 */
import { useEffect, useState } from "react";
import { addDays } from "../daily";
import { placeById } from "@/data/places";
import { loadState, type DayRecord, updateState } from "../storage";
import { demoBackend } from "./demo";
import { supabaseBackend } from "./supabase";
import type { Backend, ProfilePatch, RemoteDay, Session, SignUpResult } from "./types";

export type { Profile, ProfilePatch, Session } from "./types";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DEMO_OFF = process.env.NEXT_PUBLIC_DEMO_ACCOUNTS === "0";
/** Show "Continue with Google" (enable the Google provider in Supabase first; see docs/SUPABASE.md). */
export const googleSignInEnabled = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";

let backend: Backend | null | undefined;
export function getBackend(): Backend | null {
  if (backend !== undefined) return backend;
  if (typeof window === "undefined") return null;
  backend = URL && ANON ? supabaseBackend(URL, ANON) : DEMO_OFF ? null : demoBackend();
  return backend;
}

/** "supabase", "demo", or "off". Static, so safe to use during render. */
export const backendMode: "supabase" | "demo" | "off" = URL && ANON ? "supabase" : DEMO_OFF ? "off" : "demo";
export const backendConfigured = backendMode !== "off";

/** Current session; undefined while loading, null when signed out. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(backendConfigured ? undefined : null);
  useEffect(() => {
    const b = getBackend();
    if (!b) return;
    let live = true;
    b.getSession().then((s) => live && setSession(s));
    const off = b.onAuthChange((s) => setSession(s));
    return () => {
      live = false;
      off();
    };
  }, []);
  return session;
}

const OFF = "Accounts aren't set up on this site.";
export const sendMagicLink = (email: string) => getBackend()?.sendMagicLink(email) ?? Promise.resolve(OFF);
export const completeDemoSignIn = () => getBackend()?.completeDemoSignIn?.() ?? Promise.resolve();
export const signUpWithPassword = (email: string, password: string, username: string): Promise<SignUpResult> =>
  getBackend()?.signUpWithPassword(email, password, username) ?? Promise.resolve({ error: OFF, needsConfirm: false });
export const signInWithPassword = (email: string, password: string) =>
  getBackend()?.signInWithPassword(email, password) ?? Promise.resolve(OFF);
export const sendPasswordReset = (email: string) => getBackend()?.sendPasswordReset(email) ?? Promise.resolve(OFF);
export const completeDemoReset = () => getBackend()?.completeDemoReset?.() ?? Promise.resolve();
export const updatePassword = (password: string) => getBackend()?.updatePassword(password) ?? Promise.resolve(OFF);
export const signInWithGoogle = () => getBackend()?.signInWithGoogle() ?? Promise.resolve(OFF);
export const usernameAvailable = (name: string) => getBackend()?.usernameAvailable(name) ?? Promise.resolve(false);
export const signOut = () => getBackend()?.signOut() ?? Promise.resolve();
export const getProfile = () => getBackend()?.getProfile() ?? Promise.resolve(null);
export const updateProfile = (patch: ProfilePatch) => getBackend()?.updateProfile(patch) ?? Promise.resolve(OFF);
export const addFriend = (code: string) => getBackend()?.addFriend(code) ?? Promise.resolve("Not available");
export const removeFriend = (id: string) => getBackend()?.removeFriend(id) ?? Promise.resolve();
export const submitReport = (r: { placeId?: string; message: string; page: string }) =>
  getBackend()?.submitReport(r) ?? Promise.resolve(false);
export const deleteAccount = () => getBackend()?.deleteAccount() ?? Promise.resolve(OFF);
export const exportAccount = () => getBackend()?.exportAccount() ?? Promise.resolve(null);
export const isAdmin = () => getBackend()?.isAdmin() ?? Promise.resolve(false);

const toRemote = (d: DayRecord): RemoteDay => ({
  dateKey: d.dateKey,
  total: d.total,
  results: d.results.map((r) => ({
    placeId: r.placeId,
    score: r.score,
    distanceM: Math.round(r.distanceM),
    lat: +r.guess.lat.toFixed(5),
    lng: +r.guess.lng.toFixed(5),
  })),
});

/** Uploads a finished day if signed in. Never throws. Archive games aren't synced. */
export async function syncDay(d: DayRecord | undefined) {
  try {
    const b = getBackend();
    if (!b || !d?.completed || d.archived || !(await b.getSession())) return;
    await b.uploadDays([toRemote(d)]);
  } catch {
    /* offline */
  }
}

/**
 * Two-way sync after sign-in: uploads days only this browser has, and brings
 * down days played on other devices, so streaks and history follow your
 * account. Returns how many days came down.
 */
export async function syncHistory(): Promise<{ downloaded: number; uploaded: number }> {
  const b = getBackend();
  if (!b || !(await b.getSession())) return { downloaded: 0, uploaded: 0 };
  const local = loadState();
  const remote = await b.downloadDays();
  const remoteKeys = new Set(remote.map((d) => d.dateKey));
  const toUpload = Object.values(local.days).filter((d) => d.completed && !d.archived && !remoteKeys.has(d.dateKey));
  if (toUpload.length) await b.uploadDays(toUpload.map(toRemote));

  let downloaded = 0;
  updateState((s) => {
    for (const d of remote) {
      if (s.days[d.dateKey]?.completed) continue;
      downloaded++;
      s.days[d.dateKey] = {
        dateKey: d.dateKey,
        total: d.total,
        completed: true,
        results: d.results.map((r) => {
          const place = placeById(r.placeId);
          const guess = r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : place ? { lat: place.lat, lng: place.lng } : { lat: 0, lng: 0 };
          return { placeId: r.placeId, score: r.score, distanceM: r.distanceM, guess };
        }),
      };
    }
  });
  return { downloaded, uploaded: toUpload.length };
}

export interface LeaderboardRow {
  userId: string;
  name: string;
  username: string | null;
  badge: string | null;
  isMe: boolean;
  /** Today's total, or null if not played yet. */
  today: number | null;
  /** Sum of the last 7 days (including today). */
  week: number;
  /** Days played in the last 7. */
  weekPlayed: number;
  /** Consecutive days played, ending today (or yesterday if today isn't done yet). */
  streak: number;
}

/** You and your friends, with today's score, this week's total and streaks. */
export async function leaderboard(todayKey: string): Promise<LeaderboardRow[]> {
  const b = getBackend();
  const s = b && (await b.getSession());
  if (!b || !s) return [];
  const ids = [s.userId, ...(await b.friendIds())];
  const from = addDays(todayKey, -60);
  const [profiles, scores] = await Promise.all([b.profiles(ids), b.scores(ids, from, todayKey)]);
  const weekStart = addDays(todayKey, -6);
  return profiles
    .map((p) => {
      const mine = new Map(scores.filter((x) => x.userId === p.id).map((x) => [x.dateKey, x.total]));
      let k = mine.has(todayKey) ? todayKey : addDays(todayKey, -1);
      let streak = 0;
      while (mine.has(k)) {
        streak++;
        k = addDays(k, -1);
      }
      const week = [...mine].filter(([d]) => d >= weekStart);
      return {
        userId: p.id,
        name: p.display_name || p.username || "Anonymous",
        username: p.username,
        badge: p.featured_badge,
        isMe: p.id === s.userId,
        today: mine.get(todayKey) ?? null,
        week: week.reduce((sum, [, t]) => sum + t, 0),
        weekPlayed: week.length,
        streak,
      };
    });
}
