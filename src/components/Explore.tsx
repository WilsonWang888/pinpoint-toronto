"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CATEGORY_LABELS, ROUND_ORDER } from "@/lib/config";
import type { Category, Place } from "@/lib/types";
import { PLACES } from "@/data/places";
import { PhotoCredit } from "./Clue";
import type { MapMarker } from "./MapView";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="map map--loading">Loading map…</div>,
});

export default function Explore() {
  const [cats, setCats] = useState<Category[]>([...ROUND_ORDER]);
  const [labels, setLabels] = useState(true);
  const [selected, setSelected] = useState<Place | null>(null);

  const markers = useMemo<MapMarker[]>(
    () =>
      PLACES.filter((p) => cats.includes(p.category)).map((p) => ({
        id: p.id,
        at: p,
        className: `dot dot--${p.category}${selected?.id === p.id ? " dot--selected" : ""}`,
        label: p.name,
        onClick: () => setSelected(p),
      })),
    [cats, selected],
  );

  const toggle = (c: Category) =>
    setCats((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));

  return (
    <div className="explore">
      <header className="explore-bar">
        <Link href="/" className="link">← Home</Link>
        <div className="chips chips--scroll">
          {ROUND_ORDER.map((c) => (
            <button key={c} className={`chip chip--${c} ${cats.includes(c) ? "chip--on" : ""}`} aria-pressed={cats.includes(c)} onClick={() => toggle(c)}>
              {CATEGORY_LABELS[c]}
            </button>
          ))}
          <button className={`chip ${labels ? "chip--on" : ""}`} aria-pressed={labels} onClick={() => setLabels((v) => !v)}>
            Labels
          </button>
        </div>
      </header>
      <MapView key={labels ? "l" : "n"} markers={markers} shapes={selected?.shape} showLabels={labels} />
      {selected && (
        <aside className="explore-card">
          <button className="explore-close" onClick={() => setSelected(null)} aria-label="Close">
            ✕
          </button>
          {selected.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selected.image.src} alt={selected.name} />
          )}
          <small className="eyebrow">{CATEGORY_LABELS[selected.category]}</small>
          <h2>{selected.name}</h2>
          <p>{selected.blurb}</p>
          <PhotoCredit place={selected} />
        </aside>
      )}
    </div>
  );
}
