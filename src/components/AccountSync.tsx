"use client";

import { useEffect, useRef } from "react";
import { syncHistory, useSession } from "@/lib/backend";

export const HISTORY_SYNCED = "pinpoint-history-synced";

/**
 * When you sign in (or open the site already signed in), merge this
 * browser's history with your account so streaks follow you across devices.
 */
export default function AccountSync() {
  const session = useSession();
  const synced = useRef<string | null>(null);
  useEffect(() => {
    if (!session || synced.current === session.userId) return;
    synced.current = session.userId;
    syncHistory()
      .then(() => window.dispatchEvent(new Event(HISTORY_SYNCED)))
      .catch(() => {});
  }, [session]);
  return null;
}
