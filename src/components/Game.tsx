"use client";

import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS } from "@/lib/config";
import { earnedBadges } from "@/lib/badges";
import { syncDay } from "@/lib/backend";
import { loadDev, randomPuzzle, saveDevResults, useDev } from "@/lib/dev";
import { puzzleFor, puzzleLabel } from "@/lib/daily";
import { scoreGuess, totalScore } from "@/lib/scoring";
import { useSettings } from "@/lib/settings";
import { playSfx, revealSfx } from "@/lib/sound";
import { bestScore, loadState, updateState } from "@/lib/storage";
import type { LatLng, RoundResult } from "@/lib/types";
import { usePlayDate } from "@/lib/useToday";
import HowToPlay from "./HowToPlay";
import Results from "./Results";
import RoundView from "./RoundView";
import { track } from "@/lib/analytics";

type Phase = "guessing" | "revealed" | "done";

export default function Game() {
  const { today, date } = usePlayDate();
  const dev = useDev();
  const isArchive = !!date && !!today && date !== today;
  // Dev mode only randomizes today's puzzle; archive days play as normal.
  const devOn = dev.enabled && !isArchive;
  const devSeed = dev.seed;
  const puzzle = useMemo(
    () => (date ? (devOn ? randomPuzzle(date, devSeed) : puzzleFor(date)) : null),
    [date, devOn, devSeed],
  );
  const { settings } = useSettings();

  const [results, setResults] = useState<RoundResult[]>([]);
  const [phase, setPhase] = useState<Phase>("guessing");
  const [isRecord, setIsRecord] = useState(false);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [showTutorial, setShowTutorial] = useState(false);

  // Resume a game already started or finished today.
  useEffect(() => {
    if (!puzzle) return;
    const state = loadState();
    const devState = loadDev();
    const saved = devOn ? devState.results : state.days[puzzle.dateKey]?.results;
    const results = saved ?? [];
    /* eslint-disable react-hooks/set-state-in-effect -- hydrating from localStorage */
    if (!state.seenTutorial) setShowTutorial(true);
    setResults(results);
    setPhase(results.length >= puzzle.places.length ? "done" : "guessing");
    setIsRecord(false);
    setNewBadges([]);
    /* eslint-enable react-hooks/set-state-in-effect */
    // devOn only changes together with puzzle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle]);

  if (!puzzle) return <div className="map map--loading">Loading today&apos;s puzzle…</div>;

  const roundIdx = phase === "revealed" ? results.length - 1 : results.length;
  const place = puzzle.places[Math.min(roundIdx, puzzle.places.length - 1)];

  function submit(guess: LatLng) {
    if (!puzzle) return;
    const result = scoreGuess(place, guess);
    const next = [...results, result];
    const completed = next.length === puzzle.places.length;
    setResults(next);
    setPhase("revealed");
    playSfx(revealSfx(result.score), settings.sound);
    if (!devOn) {
      const common = { date: puzzle.dateKey, archive: isArchive };
      if (results.length === 0) track("puzzle_start", common);
      track("round_complete", { ...common, round: next.length, category: place.category, score: result.score, distance_m: Math.round(result.distanceM) });
      if (completed) track("puzzle_complete", { ...common, total: totalScore(next) });
    }
    if (devOn) {
      // Sandbox: doesn't touch history, badges or leaderboards.
      saveDevResults(next);
      return;
    }
    const prevBest = bestScore(loadState());
    const state = updateState((s) => {
      s.days[puzzle.dateKey] = {
        dateKey: puzzle.dateKey,
        results: next,
        total: totalScore(next),
        completed,
        ...(isArchive ? { archived: true } : {}),
      };
    });
    if (completed) {
      setIsRecord(prevBest !== null && totalScore(next) > prevBest);
      const earned = earnedBadges(state, puzzle.dateKey);
      const announced = new Set(state.announcedBadges ?? []);
      const fresh = [...earned].filter((b) => !announced.has(b));
      setNewBadges(fresh);
      updateState((s) => {
        s.announcedBadges = [...earned];
      });
      // Friends leaderboards are for the day's own puzzle only.
      if (!isArchive) void syncDay(state.days[puzzle.dateKey]);
    }
  }

  function nextRound() {
    if (results.length === puzzle!.places.length) {
      setPhase("done");
      playSfx("finish", settings.sound);
    } else {
      setPhase("guessing");
    }
  }

  function closeTutorial() {
    setShowTutorial(false);
    updateState((s) => {
      s.seenTutorial = true;
    });
  }

  if (phase === "done") {
    return (
      <Results
        puzzle={puzzle}
        results={results}
        isRecord={isRecord}
        newBadges={newBadges}
        isToday={today === puzzle.dateKey}
        today={today}
        dev={devOn}
      />
    );
  }

  return (
    <>
      <RoundView
        key={`${puzzle.dateKey}:${devSeed}:${roundIdx}`}
        place={place}
        left={`Round ${roundIdx + 1}/${puzzle.places.length} · ${CATEGORY_LABELS[place.category]}`}
        right={`${devOn ? "DEV" : puzzleLabel(puzzle.dateKey)}${isArchive ? " · archive" : ""} · ${totalScore(results)} pts`}
        result={phase === "revealed" ? results[results.length - 1] : null}
        onSubmit={submit}
        onNext={nextRound}
        nextLabel={results.length === puzzle.places.length ? "See results" : "Next round"}
      />
      {showTutorial && <HowToPlay onClose={closeTutorial} />}
    </>
  );
}
