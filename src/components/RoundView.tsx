"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { CATEGORY_LABELS, MAX_ROUND_SCORE } from "@/lib/config";
import { formatDistance } from "@/lib/geo";
import { useSettings } from "@/lib/settings";
import { playSfx } from "@/lib/sound";
import type { LatLng, Place, RoundResult } from "@/lib/types";
import Clue, { PhotoCredit } from "./Clue";
import type { MapMarker } from "./MapView";
import ReportDialog from "./ReportDialog";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="map map--loading">Loading map…</div>,
});

interface Props {
  place: Place;
  left: string;
  right?: string;
  /** Set once the round has been submitted. */
  result: RoundResult | null;
  onSubmit: (guess: LatLng) => void;
  onNext: () => void;
  nextLabel: string;
}

/** One round: clue, map, guess, reveal. Remount (key) per place. */
export default function RoundView({ place, left, right, result, onSubmit, onNext, nextLabel }: Props) {
  const [guess, setGuess] = useState<LatLng | null>(null);
  const [reporting, setReporting] = useState(false);
  const { settings } = useSettings();
  const shown = result?.guess ?? guess;

  const markers = useMemo<MapMarker[]>(() => {
    const m: MapMarker[] = [];
    if (shown) m.push({ id: "guess", at: shown, className: "pin pin--guess", label: "Your guess" });
    if (result) m.push({ id: "answer", at: place, className: "pin pin--answer", label: place.name });
    return m;
  }, [shown, result, place]);

  const lines = useMemo<[LatLng, LatLng][]>(
    () => (result && result.distanceM > 0 ? [[result.guess, place]] : []),
    [result, place],
  );
  const fitTo = useMemo(() => (result ? [result.guess, place] : undefined), [result, place]);

  function pick(p: LatLng) {
    setGuess(p);
    playSfx("pin", settings.sound);
  }

  function submit() {
    if (!guess) return;
    onSubmit(guess);
  }

  return (
    <div className="game">
      <header className="round-header">
        <span className="eyebrow">{left}</span>
        {right && <span className="eyebrow">{right}</span>}
      </header>

      <Clue place={place} prompt={`Where is ${place.name}?`} />

      <MapView
        markers={markers}
        lines={lines}
        shapes={result ? place.shape : undefined}
        fitTo={fitTo}
        onPick={result ? undefined : pick}
      />

      {!result ? (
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
              {result.score}/{MAX_ROUND_SCORE}
            </strong>{" "}
            <span className="muted">
              · {result.distanceM === 0 ? "right on it!" : `${formatDistance(result.distanceM)} away`}
            </span>
            <p className="blurb">
              <b>{place.name}</b> <small className="muted">({CATEGORY_LABELS[place.category]})</small>
              <br />
              {place.blurb}
            </p>
            <PhotoCredit place={place} />
            <button className="linkish" onClick={() => setReporting(true)}>
              Report a problem
            </button>
          </div>
          <button className="btn" onClick={onNext} autoFocus>
            {nextLabel}
          </button>
        </div>
      )}
      {reporting && <ReportDialog placeId={place.id} onClose={() => setReporting(false)} />}
    </div>
  );
}

