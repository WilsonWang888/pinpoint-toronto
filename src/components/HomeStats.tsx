"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { badgeById } from "@/lib/badges";
import { puzzleNumberFor } from "@/lib/daily";
import { useDev } from "@/lib/dev";
import { averageScore, currentStreak, loadState } from "@/lib/storage";
import { useToday } from "@/lib/useToday";
import { HISTORY_SYNCED } from "./AccountSync";
import Countdown from "./Countdown";

export default function HomeStats() {
  const today = useToday();
  const dev = useDev();
  const [stats, setStats] = useState<{ streak: number; avg: number | null; done: boolean; badge?: string } | null>(null);

  useEffect(() => {
    if (!today) return;
    const load = () => {
      const s = loadState();
      setStats({
        streak: currentStreak(s, today),
        avg: averageScore(s),
        done: dev.enabled ? dev.results.length >= 5 : !!s.days[today]?.completed,
        badge: s.featuredBadge,
      });
    };
    load();
    // Streaks saved to your account arrive after sign-in.
    window.addEventListener(HISTORY_SYNCED, load);
    return () => window.removeEventListener(HISTORY_SYNCED, load);
  }, [today, dev]);

  const badge = stats?.badge ? badgeById(stats.badge) : undefined;

  return (
    <>
      <p className="eyebrow">
        {today ? `Puzzle #${puzzleNumberFor(today)}` : " "}
        {badge && ` · ${badge.emoji} ${badge.name}`}
      </p>
      <Link href="/play" className="btn btn--big">
        {stats?.done ? "See today's result" : "Play today"}
      </Link>
      <div className="stats">
        <div>
          <strong>🔥 {stats?.streak ?? 0}</strong>
          <small>day streak</small>
        </div>
        <div>
          <strong>{stats?.avg ?? "–"}</strong>
          <small>average</small>
        </div>
        <div>
          <strong>
            <Countdown />
          </strong>
          <small>next puzzle</small>
        </div>
      </div>
    </>
  );
}
