"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ARCHIVE_START, dateKeyFor } from "./daily";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Today's Toronto date key, read after mount: "now" can't be baked into the
 * prerendered HTML. Returns null on the server and on the first client render.
 */
export function useToday(): string | null {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the clock is a browser-only side effect
    setKey(dateKeyFor(new Date()));
  }, []);
  return key;
}

/**
 * Uses useSearchParams, so render it inside a <Suspense> boundary.
 * The puzzle date to play: ?date=YYYY-MM-DD for an archive day (from the
 * archive's first day up to today), otherwise today. In development any date
 * is allowed, including future ones.
 */
export function usePlayDate(): { today: string | null; date: string | null } {
  const today = useToday();
  const param = useSearchParams().get("date");
  if (!today) return { today, date: null };
  const dev = process.env.NODE_ENV !== "production";
  const ok = param && DATE_RE.test(param) && (dev || (param >= ARCHIVE_START && param <= today));
  return { today, date: ok ? param : today };
}
