"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { badgeById } from "@/lib/badges";
import { puzzleNumberFor } from "@/lib/daily";
import { useDev } from "@/lib/dev";
import { averageScore, currentStreak, loadState } from "@/lib/storage";
import { useToday } from "@/lib/useToday";
import { HISTORY_SYNCED } from "./AccountSync";
import Countdown from "./Countdown";
import HowToPlay from "./HowToPlay";

const longDate = (dateKey: string) =>
  new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** The home card: today's puzzle, play button, how to play, streak / average / countdown. */
export default function HomeStats() {
  const today = useToday();
  const dev = useDev();
  const [stats, setStats] = useState<{ streak: number; avg: number | null; done: boolean; badge?: string } | null>(null);
  const [howTo, setHowTo] = useState(false);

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
        {today ? `Puzzle #${puzzleNumberFor(today)} · ${longDate(today)}` : " "}
        {badge && ` · ${badge.emoji} ${badge.name}`}
      </p>
      <h1 className="hero-title">How well do you know the 6ix?</h1>
      <p className="tagline">Five places. One map. A new puzzle every day at midnight.</p>
      <div className="home-actions">
        <Link href="/play" className="btn btn--big">
          {stats?.done ? "See today's result" : "Play today's puzzle"}
        </Link>
        <button
          className="btn btn--ghost"
          onClick={() => {
            setHowTo(true);
            track("tutorial_open");
          }}
        >
          How to play
        </button>
      </div>
      <div className="stats home-stats">
        <div>
          <strong>
            <svg className="flame" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z" />
            </svg>
            {stats?.streak ?? 0}
          </strong>
          <small>day streak</small>
        </div>
        <div>
          <strong>{stats?.avg ?? "–"}</strong>
          <small>average score</small>
        </div>
        <div>
          <strong>
            <Countdown />
          </strong>
          <small>next puzzle</small>
        </div>
      </div>
      {howTo && <HowToPlay onClose={() => setHowTo(false)} />}
    </>
  );
}
