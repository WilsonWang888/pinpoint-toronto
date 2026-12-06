"use client";

/**
 * Anonymous engagement logging. Events go to the `events` table
 * (supabase/migrations/0004_account_admin_logging.sql) and are summarized on
 * /admin. In demo mode they stay in this browser.
 *
 * - Off when the player turns off "Share anonymous usage stats", or the
 *   browser sends Global Privacy Control / Do Not Track.
 * - Identified by a random id kept in this browser, plus the account id when
 *   signed in. No IP addresses, emails or names are stored.
 * - Not sent from `npm run dev` with a real Supabase project (so testing
 *   doesn't pollute the numbers) unless NEXT_PUBLIC_ANALYTICS_DEV=1.
 */
import { backendMode, getBackend } from "./backend";
import type { LoggedEvent } from "./backend/types";
import { load as loadSettings } from "./settings";

export type EventName =
  | "page_view"
  | "puzzle_start"
  | "round_complete"
  | "puzzle_complete"
  | "share"
  | "practice_round"
  | "sign_up"
  | "sign_in"
  | "magic_link_sent"
  | "password_reset_sent"
  | "sign_out"
  | "friend_add"
  | "report_sent"
  | "data_export"
  | "account_delete"
  | "tutorial_open";

export type EventProps = Record<string, string | number | boolean | null>;

const ANON_KEY = "pinpoint-toronto:anon-id";
const FLUSH_MS = 3000;
const MAX_BATCH = 20;

let queue: LoggedEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;
let memoryId: string | null = null;

function anonId(): string {
  try {
    let id = window.localStorage.getItem(ANON_KEY);
    if (!id) {
      id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return (memoryId ??= `mem-${Math.random().toString(36).slice(2, 14)}`);
  }
}

const devSkip = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ANALYTICS_DEV !== "1";

export function analyticsAllowed(): boolean {
  if (typeof window === "undefined" || backendMode === "off") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl || nav.doNotTrack === "1") return false;
  return loadSettings().analytics;
}

export function track(name: EventName, props: EventProps = {}): void {
  if (!analyticsAllowed()) return;
  if (devSkip && backendMode === "supabase") {
    console.debug("[analytics]", name, props);
    return;
  }
  queue.push({ anon_id: anonId(), name, props, path: window.location.pathname.slice(0, 200) });
  listen();
  if (queue.length >= MAX_BATCH) flush();
  else timer ??= setTimeout(flush, FLUSH_MS);
}

export function flush(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!queue.length) return;
  // Turned off since these were queued: drop them.
  if (!analyticsAllowed()) {
    queue = [];
    return;
  }
  const batch = queue;
  queue = [];
  getBackend()?.logEvents(batch).catch(() => {});
}

function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  window.addEventListener("pagehide", flush);
}
