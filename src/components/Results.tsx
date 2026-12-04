"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS, MAX_DAILY_SCORE } from "@/lib/config";
import { formatDistance } from "@/lib/geo";
import { scoreEmoji, titleForScore, totalScore } from "@/lib/scoring";
import { shareText } from "@/lib/share";
import type { DailyPuzzle, RoundResult } from "@/lib/types";
import { badgeById } from "@/lib/badges";
import Countdown from "./Countdown";
import TodayMap from "./TodayMap";

interface Props {
  puzzle: DailyPuzzle;
  results: RoundResult[];
  isRecord: boolean;
  newBadges: string[];
  isToday: boolean;
  /** Random dev-mode puzzle: not saved to history or shareable. */
  dev?: boolean;
}

export default function Results({ puzzle, results, isRecord, newBadges, isToday, dev }: Props) {
  const [copied, setCopied] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const total = totalScore(results);

  async function share() {
    const text = shareText(puzzle.number, results);
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      /* cancelled or unavailable */
    }
  }

  return (
    <section className="panel results">
      <p className="eyebrow">{dev ? "Dev mode · random places" : `Pinpoint Toronto #${puzzle.number}`}</p>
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
          {copied ? "Copied!" : "Share result"}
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
      <nav className="row-center">
        <Link href="/practice" className="link">Practice</Link>
        <Link href="/friends" className="link">Friends</Link>
        <Link href="/" className="link">Home</Link>
      </nav>
    </section>
  );
}
