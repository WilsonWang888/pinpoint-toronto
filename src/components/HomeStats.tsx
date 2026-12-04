"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { puzzleNumberFor } from "@/lib/daily";
import { averageScore, currentStreak, loadState } from "@/lib/storage";
import { useToday } from "@/lib/useToday";
import Countdown from "./Countdown";

export default function HomeStats() {
  const today = useToday();
  const [stats, setStats] = useState<{ streak: number; avg: number | null; done: boolean } | null>(null);

  useEffect(() => {
    if (!today) return;
    const s = loadState();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
    setStats({ streak: currentStreak(s, today), avg: averageScore(s), done: !!s.days[today]?.completed });
  }, [today]);

  return (
    <>
      <p className="eyebrow">{today ? `Puzzle #${puzzleNumberFor(today)}` : " "}</p>
      <Link href="/play" className="btn btn--big">
        {stats?.done ? "See today's result" : "Play today"}
      </Link>
      <div className="stats">
        <div>
          <strong>{stats?.streak ?? 0}</strong>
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
