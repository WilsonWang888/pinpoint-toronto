"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ARCHIVE_SAMPLE_DAYS, MAX_DAILY_SCORE } from "@/lib/config";
import { archiveDates, formatDateKey, isSample, puzzleLabel } from "@/lib/daily";
import { titleForScore } from "@/lib/scoring";
import { loadState, type SavedState } from "@/lib/storage";
import { useToday } from "@/lib/useToday";

/** Every past puzzle, with your score or a Play button. */
export default function Archive() {
  const today = useToday();
  const [state, setState] = useState<SavedState | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
    setState(loadState());
  }, []);

  if (!today || !state) return <section className="panel"><p className="muted">Loading…</p></section>;

  const dates = archiveDates(today);
  const played = dates.filter((d) => state.days[d]?.completed).length;

  return (
    <section className="panel panel--wide">
      <h1 className="page-title">Archive</h1>
      <p className="muted">
        Missed a day? Play any past puzzle. Archive games count toward your average, but not your streak or
        friends leaderboards.
        {ARCHIVE_SAMPLE_DAYS > 0 && " Puzzles from before launch are samples."}
      </p>
      <p className="eyebrow">
        {played} of {dates.length} played
      </p>
      <Link href="/play" className="btn">Play today&apos;s puzzle</Link>
      <ol className="archive-list">
        {dates.map((d) => {
          const rec = state.days[d];
          const status = rec?.completed ? "done" : rec?.results.length ? "started" : "new";
          return (
            <li key={d} className={`archive-item archive-item--${status}`}>
              <Link href={`/play?date=${d}`}>
                <span className="archive-when">
                  <b>{puzzleLabel(d)}</b>
                  <small>{formatDateKey(d)}{isSample(d) ? " · sample" : ""}</small>
                </span>
                <span className="archive-score">
                  {status === "done" ? (
                    <>
                      <b>{rec!.total}</b>/{MAX_DAILY_SCORE}
                      <small>{titleForScore(rec!.total)}</small>
                    </>
                  ) : status === "started" ? (
                    <small>Continue · round {rec!.results.length + 1}/5</small>
                  ) : (
                    <span className="archive-play">Play ▶</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <Link href="/" className="link">Home</Link>
    </section>
  );
}
