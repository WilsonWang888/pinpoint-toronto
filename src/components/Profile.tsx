"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BADGES, earnedBadges } from "@/lib/badges";
import { backendConfigured, updateProfile } from "@/lib/backend";
import AccountCard from "./AccountCard";
import { MAX_DAILY_SCORE } from "@/lib/config";
import { puzzleNumberFor } from "@/lib/daily";
import { titleForScore } from "@/lib/scoring";
import { averageScore, bestScore, currentStreak, loadState, longestStreak, type SavedState, updateState } from "@/lib/storage";
import { useToday } from "@/lib/useToday";

export default function Profile() {
  const today = useToday();
  const [state, setState] = useState<SavedState | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
    setState(loadState());
  }, []);

  if (!state || !today) return <section className="panel"><p className="muted">Loading…</p></section>;

  const earned = earnedBadges(state, today);
  const days = Object.values(state.days).filter((d) => d.completed).sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  function feature(id: string) {
    const next = updateState((s) => {
      s.featuredBadge = s.featuredBadge === id ? undefined : id;
    });
    setState(next);
    if (backendConfigured) void updateProfile({ featured_badge: next.featuredBadge ?? null });
  }

  return (
    <section className="panel panel--wide">
      <h1 className="page-title">Your stats</h1>
      <AccountCard />
      <div className="stats stats--4">
        <div><strong>{days.length}</strong><small>played</small></div>
        <div><strong>{averageScore(state) ?? "–"}</strong><small>average</small></div>
        <div><strong>{bestScore(state) ?? "–"}</strong><small>best</small></div>
        <div><strong>{currentStreak(state, today)}</strong><small>streak (best {longestStreak(state)})</small></div>
      </div>

      <h2 className="section-title">Badges</h2>
      <p className="muted">Tap an earned badge to feature it next to your name.</p>
      <ul className="badges">
        {BADGES.map((b) => {
          const has = earned.has(b.id);
          return (
            <li key={b.id}>
              <button
                className={`badge ${has ? "badge--earned" : ""} ${state.featuredBadge === b.id ? "badge--featured" : ""}`}
                disabled={!has}
                onClick={() => feature(b.id)}
                aria-pressed={state.featuredBadge === b.id}
              >
                <span className="badge-emoji">{has ? b.emoji : "🔒"}</span>
                <b>{b.name}</b>
                <small>{b.description}</small>
              </button>
            </li>
          );
        })}
      </ul>

      {days.length > 0 && (
        <>
          <h2 className="section-title">History</h2>
          <ol className="round-list">
            {days.slice(0, 30).map((d) => (
              <li key={d.dateKey}>
                <span>
                  <small>{d.dateKey}</small>#{puzzleNumberFor(d.dateKey)} · {titleForScore(d.total)}
                </span>
                <span>{d.total}/{MAX_DAILY_SCORE}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      <Link href="/" className="link">Home</Link>
    </section>
  );
}
