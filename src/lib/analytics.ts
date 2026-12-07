"use client";

/**
 * Anonymous engagement logging. Events go to the `events` table
 * (supabase/migrations/0004_account_admin_logging.sql) and are summarized on
 * /admin. In demo mode they stay in this browser.
 *
 * - Off only when the player turns off "Share anonymous usage stats" in
 *   Settings (browser Do Not Track / GPC signals don't change it).
 * - Every event has the browser time (client_at) and the server time
 *   (created_at), a random id kept in this browser (anon_id) and, when signed
 *   in, the account id. Events from before signing in are linked to the
 *   account at sign-in (claimEvents). No IP addresses, emails or names.
 * - Not sent from `npm run dev` with a real Supabase project (so testing
 *   doesn't pollute the numbers) unless NEXT_PUBLIC_ANALYTICS_DEV=1.
 */
import { backendMode, getBackend } from "./backend";
import type { LoggedEvent } from "./backend/types";
import { load as loadSettings } from "./settings";

export type EventName =
  | "page_view"
  | "puzzle_view"
  | "puzzle_start"
  | "round_complete"
  | "puzzle_leave"
  | "puzzle_complete"
  | "share"
  | "invite_copy"
  | "share_open"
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
const VIA_KEY = "pinpoint-toronto:via";
/** Events that also record which share link brought the player here, if any. */
const ATTRIBUTED: EventName[] = ["puzzle_start", "puzzle_complete", "sign_up", "friend_add"];
const FLUSH_MS = 3000;
const MAX_BATCH = 20;

let queue: LoggedEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;
let memoryId: string | null = null;

export function anonId(): string {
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
  return loadSettings().analytics;
}

export function track(name: EventName, props: EventProps = {}): void {
  if (!analyticsAllowed()) return;
  if (devSkip && backendMode === "supabase") {
    console.debug("[analytics]", name, props);
    return;
  }
  const via = ATTRIBUTED.includes(name) ? referralId() : null;
  if (via) props = { ...props, via };
  queue.push({ anon_id: anonId(), client_at: new Date().toISOString(), name, props, path: window.location.pathname.slice(0, 200) });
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

// ── Share links ───────────────────────────────────────────────────────

/** A fresh id for one shared result or invite link (?via=…). */
export function newShareId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-2);
}

/** The share link that first brought this browser here, if any. */
export function referralId(): string | null {
  try {
    return window.localStorage.getItem(VIA_KEY);
  } catch {
    return null;
  }
}

/**
 * On page load: if the URL has ?via=<share id>, log `share_open` (noting
 * whether this browser had never visited before), remember the id so later
 * plays and sign-ups are attributed to it (first link wins), and tidy the URL.
 */
export function captureReferral(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const via = url.searchParams.get("via");
  if (!via) return;
  url.searchParams.delete("via");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  if (!/^[a-z0-9]{6,16}$/.test(via)) return;
  let firstVisit = false;
  try {
    firstVisit = window.localStorage.getItem(ANON_KEY) === null;
    if (!window.localStorage.getItem(VIA_KEY)) window.localStorage.setItem(VIA_KEY, via);
  } catch {
    /* ignore */
  }
  track("share_open", { share_id: via, first_visit: firstVisit, landing: url.pathname.slice(0, 100) });
}
