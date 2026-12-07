"use client";

/**
 * Client error reporting. Errors go to the `client_errors` table and show up
 * on /admin. If a Sentry SDK is ever added (window.Sentry), errors are passed
 * to it as well.
 *
 * Kept small on purpose: deduplicated, at most 10 per page load, no form
 * contents or personal data, and known browser noise is ignored.
 */
import { anonId } from "./analytics";
import { backendMode, getBackend } from "./backend";

const MAX_PER_PAGE = 10;
const seen = new Set<string>();
let sent = 0;

const NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
  /AbortError|The operation was aborted/i,
  /NEXT_REDIRECT|NEXT_NOT_FOUND/,
];

const devSkip = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ANALYTICS_DEV !== "1";

function describe(err: unknown): { message: string; stack: string | null } {
  if (err instanceof Error) return { message: `${err.name}: ${err.message}`, stack: err.stack ?? null };
  if (typeof err === "string") return { message: err, stack: null };
  try {
    return { message: JSON.stringify(err).slice(0, 500), stack: null };
  } catch {
    return { message: String(err), stack: null };
  }
}

/** Report an error. `source` says where it was caught: window, promise, route, global, map, manual. */
export function reportError(err: unknown, source = "manual"): void {
  if (typeof window === "undefined") return;
  const { message, stack } = describe(err);
  if (!message || NOISE.some((re) => re.test(message) || (stack && re.test(stack)))) return;

  const w = window as Window & { Sentry?: { captureException?: (e: unknown) => void } };
  w.Sentry?.captureException?.(err);

  const key = `${source}|${message}`;
  if (seen.has(key) || sent >= MAX_PER_PAGE) return;
  seen.add(key);
  if (devSkip && backendMode === "supabase") return; // console already shows it in dev
  sent++;
  getBackend()
    ?.logError({
      anon_id: anonId(),
      client_at: new Date().toISOString(),
      message: message.slice(0, 500),
      stack: stack?.slice(0, 4000) ?? null,
      path: window.location.pathname.slice(0, 200),
      user_agent: navigator.userAgent.slice(0, 300),
      source: source.slice(0, 40),
    })
    .catch(() => {});
}

let installed = false;
/** Catches uncaught errors and unhandled promise rejections. Call once. */
export function installErrorHandlers(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => reportError(e.error ?? e.message, "window"));
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason, "promise"));
}
