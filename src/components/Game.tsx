"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS, MAX_DAILY_SCORE, MAX_ROUND_SCORE } from "@/lib/config";
import { puzzleFor } from "@/lib/daily";
import { formatDistance } from "@/lib/geo";
import { scoreGuess, titleForScore, totalScore } from "@/lib/scoring";
import { loadState, saveDay } from "@/lib/storage";
import type { DailyPuzzle, LatLng, RoundResult } from "@/lib/types";
import { useToday } from "@/lib/useToday";
import Countdown from "./Countdown";

const GameMap = dynamic(() => import("./GameMap"), {
  ssr: false,
  loading: () => <div className="map map--loading">Loading map…</div>,
});

type Phase = "guessing" | "revealed" | "done";

function shareText(puzzle: DailyPuzzle, results: RoundResult[]) {
  const squares = results
    .map((r) => (r.score >= 80 ? "🟩" : r.score >= 40 ? "🟨" : "🟥"))
    .join("");
  return `Pinpoint Toronto #${puzzle.number}: ${totalScore(results)}/${MAX_DAILY_SCORE}\n${squares}`;
}

export default function Game() {
  const today = useToday();
  const puzzle = useMemo(() => (today ? puzzleFor(today) : null), [today]);

  const [results, setResults] = useState<RoundResult[]>([]);
  const [guess, setGuess] = useState<LatLng | null>(null);
  const [phase, setPhase] = useState<Phase>("guessing");
  const [copied, setCopied] = useState(false);

  // Resume a game already started or finished today.
  useEffect(() => {
    if (!puzzle) return;
    const saved = loadState().days[puzzle.dateKey];
    if (!saved) return;
    /* eslint-disable react-hooks/set-state-in-effect -- hydrating from localStorage */
    setResults(saved.results);
    setPhase(saved.completed ? "done" : "guessing");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [puzzle]);

  if (!puzzle) return <div className="map map--loading">Loading today&apos;s puzzle…</div>;

  const roundIdx = phase === "revealed" ? results.length - 1 : results.length;
  const place = puzzle.places[Math.min(roundIdx, puzzle.places.length - 1)];
  const last = results[results.length - 1];

  function submit() {
    if (!puzzle || !guess) return;
    const next = [...results, scoreGuess(place, guess)];
    setResults(next);
    setPhase("revealed");
    saveDay({
      dateKey: puzzle.dateKey,
      results: next,
      total: totalScore(next),
      completed: next.length === puzzle.places.length,
    });
  }

  function nextRound() {
    setGuess(null);
    setPhase(results.length === puzzle!.places.length ? "done" : "guessing");
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(shareText(puzzle!, results));
      setCopied(true);
    } catch {
      /* clipboard unavailable */
    }
  }

  if (phase === "done") {
    const total = totalScore(results);
    return (
      <section className="panel results">
        <p className="eyebrow">Pinpoint Toronto #{puzzle.number}</p>
        <h1 className="score-big">
          {total}
          <span>/{MAX_DAILY_SCORE}</span>
        </h1>
        <p className="tier">{titleForScore(total)}</p>
        <ol className="round-list">
          {results.map((r, i) => (
            <li key={r.placeId}>
              <span>
                <small>{CATEGORY_LABELS[puzzle.places[i].category]}</small>
                {puzzle.places[i].name}
              </span>
              <span>
                {r.score} <small>· {formatDistance(r.distanceM)}</small>
              </span>
            </li>
          ))}
        </ol>
        <button className="btn" onClick={share}>
          {copied ? "Copied!" : "Share result"}
        </button>
        <p className="muted">
          Next puzzle in <Countdown />
        </p>
        <Link href="/" className="link">
          Home
        </Link>
      </section>
    );
  }

  return (
    <div className="game">
      <header className="round-header">
        <span className="eyebrow">
          Round {roundIdx + 1}/{puzzle.places.length} · {CATEGORY_LABELS[place.category]}
        </span>
        <span className="eyebrow">{totalScore(results)} pts</span>
      </header>

      <div className="clue">
        {place.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={place.image.src} alt="" className="clue-photo" />
        ) : (
          <div className="clue-photo clue-photo--placeholder">Photo coming soon</div>
        )}
        <h2>Where is {place.name}?</h2>
      </div>

      <GameMap
        guess={guess ?? (phase === "revealed" ? last.guess : null)}
        answer={phase === "revealed" ? place : null}
        onGuess={phase === "guessing" ? setGuess : undefined}
      />

      {phase === "guessing" ? (
        <div className="action-bar">
          <span className="muted">{guess ? "Adjust or lock it in" : "Tap the map to place your guess"}</span>
          <button className="btn" disabled={!guess} onClick={submit}>
            Submit guess
          </button>
        </div>
      ) : (
        <div className="action-bar reveal">
          <div>
            <strong>
              {last.score}/{MAX_ROUND_SCORE}
            </strong>{" "}
            <span className="muted">· {formatDistance(last.distanceM)} away</span>
            <p className="blurb">{place.blurb}</p>
          </div>
          <button className="btn" onClick={nextRound}>
            {results.length === puzzle.places.length ? "See results" : "Next round"}
          </button>
        </div>
      )}
    </div>
  );
}
