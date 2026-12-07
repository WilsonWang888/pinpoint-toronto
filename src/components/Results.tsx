"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS, MAX_DAILY_SCORE } from "@/lib/config";
import { formatDistance } from "@/lib/geo";
import { scoreEmoji, titleForScore, totalScore } from "@/lib/scoring";
import { addDays, ARCHIVE_START, formatDateKey, puzzleLabel } from "@/lib/daily";
import { shareText } from "@/lib/share";
import type { DailyPuzzle, RoundResult } from "@/lib/types";
import { badgeById } from "@/lib/badges";
import Countdown from "./Countdown";
import TodayMap from "./TodayMap";
import { newShareId, track } from "@/lib/analytics";

interface Props {
  puzzle: DailyPuzzle;
  results: RoundResult[];
  isRecord: boolean;
  newBadges: string[];
  isToday: boolean;
  /** Today's date key, for previous/next-day links. */
  today?: string | null;
  /** Random dev-mode puzzle: not saved to history or shareable. */
  dev?: boolean;
}

export default function Results({ puzzle, results, isRecord, newBadges, isToday, today, dev }: Props) {
  const [copied, setCopied] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const total = totalScore(results);

  const label = puzzleLabel(puzzle.dateKey);
  const prevDay = addDays(puzzle.dateKey, -1);
  const nextDay = addDays(puzzle.dateKey, 1);

  async function share() {
    const shareId = dev ? undefined : newShareId();
    const text = shareText(puzzle.number, results, label, shareId);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers / insecure contexts: fall back to a hidden textarea.
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    if (!dev) track("share", { date: puzzle.dateKey, total, share_id: shareId ?? null });
  }

  return (
    <section className="panel results">
      <p className="eyebrow">
        {dev ? "Dev mode · random places" : `Pinpoint Toronto ${label}`}
        {!dev && !isToday && ` · ${formatDateKey(puzzle.dateKey)}`}
      </p>
      <h1 className="score-big">
        {total}
        <span>/{MAX_DAILY_SCORE}</span>
      </h1>
      <p className="tier">{titleForScore(total)}</p>
      {isRecord && <p className="badge-pill">New personal best!</p>}
      {newBadges.map((id) => {
        const b = badgeById(id);
        return b ? (
          <p key={id} className="badge-pill">
            {b.emoji} Badge earned: <b>{b.name}</b>
          </p>
        ) : null;
      })}
      <ol className="round-list">
        {results.map((r, i) => (
          <li key={r.placeId}>
            <span>
              <small>{CATEGORY_LABELS[puzzle.places[i].category]}</small>
              {puzzle.places[i].name}
            </span>
            <span>
              {scoreEmoji(r.score)} {r.score} <small>· {formatDistance(r.distanceM)}</small>
            </span>
          </li>
        ))}
      </ol>
      <div className="row-center">
        <button className="btn" onClick={share} disabled={dev}>
          {copied ? "Copied to clipboard!" : "Share result"}
        </button>
        <button className="btn btn--ghost" onClick={() => setShowMap((v) => !v)}>
          {showMap ? "Hide map" : "Today's map"}
        </button>
      </div>
      {showMap && <TodayMap places={puzzle.places} results={results} />}
      {isToday && (
        <p className="muted">
          Next puzzle in <Countdown />
        </p>
      )}
      {!dev && today && (
        <nav className="row-center day-nav" aria-label="Other days">
          {prevDay >= ARCHIVE_START && (
            <Link href={`/play?date=${prevDay}`} className="btn btn--ghost">◀ Previous day</Link>
          )}
          {!isToday && nextDay < today && (
            <Link href={`/play?date=${nextDay}`} className="btn btn--ghost">Next day ▶</Link>
          )}
          {!isToday && (
            <Link href="/play" className="btn btn--ghost">Back to today</Link>
          )}
        </nav>
      )}
      <nav className="row-center">
        <Link href="/archive" className="link">Archive</Link>
        <Link href="/practice" className="link">Practice</Link>
        <Link href="/friends" className="link">Friends</Link>
        <Link href="/" className="link">Home</Link>
      </nav>
    </section>
  );
}
