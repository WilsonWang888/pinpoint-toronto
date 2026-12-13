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
 * - Each event also carries today's visitor key (vk, from /api/vk): a
 *   daily-changing code derived from the network address and browser with a
 *   server secret, so fresh browsers on the same network and device (private
 *   tabs, in-app browsers) count as one visitor. The address isn't stored.
 * - Only logged on the real site (SITE_HOST), not on vercel.app or preview
 *   addresses, and never from bots or automated browsers.
 * - Not sent from `npm run dev` with a real Supabase project (so testing
 *   doesn't pollute the numbers) unless NEXT_PUBLIC_ANALYTICS_DEV=1.
 */
import { backendMode, getBackend } from "./backend";
import { browserInfo } from "./browser";
import { SITE_HOST } from "./config";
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

let here: boolean | null = null;
/** Bots, automated browsers and other addresses (vercel.app, previews) aren't logged. */
function loggableHere(): boolean {
  if (here !== null) return here;
  const bot = browserInfo(navigator.userAgent, navigator.webdriver === true).bot;
  const host = window.location.hostname;
  const devHost = host === "localhost" || host === "127.0.0.1";
  // Demo mode keeps events in this browser, so it logs anywhere.
  const hostOk = backendMode !== "supabase" || host === SITE_HOST || (devHost && process.env.NEXT_PUBLIC_ANALYTICS_DEV === "1");
  return (here = !bot && hostOk);
}

/** This browser's label for usage stats, e.g. "Safari · iPhone". */
export const browserLabel = () => (typeof navigator === "undefined" ? null : browserInfo(navigator.userAgent).label);

// ── Visitor key (see /api/vk) ─────────────────────────────────────────
let vk: string | null = null;
let vkDay: string | null = null;
let vkPending: Promise<void> | null = null;

/** Fetches today's visitor key once per page and day; resolves within ~1.5 s even if the request hangs. */
function ensureVisitorKey(): Promise<void> {
  if (backendMode !== "supabase") return Promise.resolve();
  const day = new Date().toDateString();
  if (vkDay === day) return vkPending ?? Promise.resolve();
  vkDay = day;
  vk = null;
  const req = fetch("/api/vk", { cache: "no-store" })
    .then((r) => (r.status === 200 ? r.json() : null))
    .then((j: { vk?: unknown } | null) => {
      if (j && typeof j.vk === "string") vk = j.vk;
    })
    .catch(() => {});
  vkPending = Promise.race([req, new Promise<void>((r) => setTimeout(r, 1500))]).then(() => {
    vkPending = null;
  });
  return vkPending;
}

export function track(name: EventName, props: EventProps = {}): void {
  if (!analyticsAllowed() || !loggableHere()) return;
  if (devSkip && backendMode === "supabase") {
    console.debug("[analytics]", name, props);
    return;
  }
  const via = ATTRIBUTED.includes(name) ? referralId() : null;
  if (via) props = { ...props, via };
  queue.push({ anon_id: anonId(), client_at: new Date().toISOString(), name, props, path: window.location.pathname.slice(0, 200) });
  listen();
  void ensureVisitorKey();
  if (queue.length >= MAX_BATCH) flush();
  else timer ??= setTimeout(flush, FLUSH_MS);
}

/** Sends queued events. On page hide it sends at once; otherwise it waits briefly for the visitor key. */
export function flush(unloading = false): void {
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
  const send = () => {
    const key = vk;
    const out = key ? batch.map((e) => ("vk" in e.props ? e : { ...e, props: { ...e.props, vk: key } })) : batch;
    getBackend()?.logEvents(out).catch(() => {});
  };
  if (unloading || !vkPending) send();
  else void vkPending.then(send);
}

function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush(true));
  window.addEventListener("pagehide", () => flush(true));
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
