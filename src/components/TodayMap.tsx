"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { LatLng, Place, RoundResult } from "@/lib/types";
import type { MapMarker } from "./MapView";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="map map--loading">Loading map…</div>,
});

/** All of a day's answers, with your guesses joined to them. */
export default function TodayMap({ places, results }: { places: Place[]; results: RoundResult[] }) {
  const { markers, lines, fit } = useMemo(() => {
    const markers: MapMarker[] = [];
    const lines: [LatLng, LatLng][] = [];
    const fit: LatLng[] = [];
    places.forEach((p, i) => {
      markers.push({ id: `a${i}`, at: p, className: "pin pin--answer pin--numbered", label: `${i + 1}. ${p.name}` });
      fit.push(p);
      const r = results[i];
      if (r) {
        markers.push({ id: `g${i}`, at: r.guess, className: "pin pin--guess", label: `Your guess for ${p.name}` });
        if (r.distanceM > 0) lines.push([r.guess, p]);
        fit.push(r.guess);
      }
    });
    return { markers, lines, fit };
  }, [places, results]);

  return (
    <div className="today-map">
      <MapView markers={markers} lines={lines} fitTo={fit} className="map map--card" />
      <ol className="legend">
        {places.map((p) => (
          <li key={p.id}>
            <span className="pin pin--answer pin--inline" /> {p.name}
          </li>
        ))}
      </ol>
    </div>
  );
}
