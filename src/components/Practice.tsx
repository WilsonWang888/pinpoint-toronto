"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS, ROUND_ORDER } from "@/lib/config";
import { scoreGuess } from "@/lib/scoring";
import { useSettings } from "@/lib/settings";
import { playSfx, revealSfx } from "@/lib/sound";
import type { Category, LatLng, Place, RoundResult } from "@/lib/types";
import { PLACES, placeById } from "@/data/places";
import RoundView from "./RoundView";
import { track } from "@/lib/analytics";

type PhotoFilter = "any" | "with" | "without";
const MISSED_BELOW = 50;

function pickNext(pool: Place[], recent: string[]): Place | null {
  if (!pool.length) return null;
  const fresh = pool.filter((p) => !recent.includes(p.id));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(Math.random() * from.length)];
}

export default function Practice() {
  const { settings } = useSettings();
  const [cats, setCats] = useState<Category[]>([...ROUND_ORDER]);
  const [photos, setPhotos] = useState<PhotoFilter>("any");
  const [wellKnown, setWellKnown] = useState(true);
  const [current, setCurrent] = useState<Place | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [history, setHistory] = useState<RoundResult[]>([]);
  const [retryQueue, setRetryQueue] = useState<string[]>([]);
  const [retrying, setRetrying] = useState(false);

  const pool = PLACES.filter(
    (p) =>
      cats.includes(p.category) &&
      (!wellKnown || p.tier === 1) &&
      (photos === "any" || (photos === "with" ? !!p.image : !p.image)),
  );
  const avg = history.length ? Math.round(history.reduce((s, r) => s + r.score, 0) / history.length) : null;
  const missed = [...new Set(history.filter((r) => r.score < MISSED_BELOW).map((r) => r.placeId))];

  function start(retry = false) {
    setRetrying(retry);
    if (retry) {
      setRetryQueue(missed.slice(1));
      setCurrent(placeById(missed[0]) ?? null);
    } else {
      setCurrent(pickNext(pool, history.slice(-20).map((r) => r.placeId)));
    }
    setResult(null);
  }

  function submit(guess: LatLng) {
    if (!current) return;
    const r = scoreGuess(current, guess);
    setResult(r);
    setHistory((h) => [...h, r]);
    track("practice_round", { category: current.category, score: r.score });
    playSfx(revealSfx(r.score), settings.sound);
  }

  function next() {
    if (retrying) {
      if (!retryQueue.length) {
        setCurrent(null);
        setRetrying(false);
        return;
      }
      setCurrent(placeById(retryQueue[0]) ?? null);
      setRetryQueue((q) => q.slice(1));
    } else {
      setCurrent(pickNext(pool, [...history.slice(-20).map((r) => r.placeId)]));
    }
    setResult(null);
  }

  if (current) {
    return (
      <>
        <RoundView
          key={`${current.id}:${history.length}`}
          place={current}
          left={`Practice · ${CATEGORY_LABELS[current.category]}${retrying ? " · retry" : ""}`}
          right={avg !== null ? `avg ${avg} · ${history.length} played` : undefined}
          result={result}
          onSubmit={submit}
          onNext={next}
          nextLabel={retrying && !retryQueue.length ? "Done" : "Next place"}
        />
        <button className="practice-exit" onClick={() => setCurrent(null)}>
          ✕ End practice
        </button>
      </>
    );
  }

  const toggle = (c: Category) =>
    setCats((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));

  return (
    <section className="panel">
      <h1 className="page-title">Practice</h1>
      <p className="muted">Doesn&apos;t count toward your daily score or streak.</p>
      <div className="chips" role="group" aria-label="Categories">
        {ROUND_ORDER.map((c) => (
          <button key={c} className={`chip ${cats.includes(c) ? "chip--on" : ""}`} aria-pressed={cats.includes(c)} onClick={() => toggle(c)}>
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Photos">
        {(["any", "with", "without"] as PhotoFilter[]).map((f) => (
          <button key={f} className={`chip ${photos === f ? "chip--on" : ""}`} aria-pressed={photos === f} onClick={() => setPhotos(f)}>
            {f === "any" ? "All places" : f === "with" ? "With photos" : "Without photos"}
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Difficulty">
        <button className={`chip ${wellKnown ? "chip--on" : ""}`} aria-pressed={wellKnown} onClick={() => setWellKnown(true)}>
          Well-known places
        </button>
        <button className={`chip ${!wellKnown ? "chip--on" : ""}`} aria-pressed={!wellKnown} onClick={() => setWellKnown(false)}>
          Include deep cuts
        </button>
      </div>
      <p className="muted">{pool.length} places</p>
      <button className="btn btn--big" disabled={!pool.length} onClick={() => start(false)}>
        {history.length ? "Keep going" : "Start"}
      </button>
      {history.length > 0 && (
        <div className="stats">
          <div>
            <strong>{history.length}</strong>
            <small>played</small>
          </div>
          <div>
            <strong>{avg}</strong>
            <small>session avg</small>
          </div>
          <div>
            <strong>{missed.length}</strong>
            <small>missed</small>
          </div>
        </div>
      )}
      {missed.length > 0 && (
        <button className="btn btn--ghost" onClick={() => start(true)}>
          Retry {missed.length} missed
        </button>
      )}
      <Link href="/" className="link">Home</Link>
    </section>
  );
}
