"use client";

import { useEffect, useState } from "react";
import { dateKeyFor } from "./daily";

/**
 * Today's Toronto date key, read after mount: "now" can't be baked into the
 * prerendered HTML. Returns null on the server and on the first client render.
 * Pass ?date=YYYY-MM-DD in development to play another day.
 */
export function useToday(): string | null {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    const override =
      process.env.NODE_ENV !== "production"
        ? new URLSearchParams(window.location.search).get("date")
        : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the clock is a browser-only side effect
    setKey(override && /^\d{4}-\d{2}-\d{2}$/.test(override) ? override : dateKeyFor(new Date()));
  }, []);
  return key;
}
