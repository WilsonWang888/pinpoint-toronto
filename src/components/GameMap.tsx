"use client";

import { useEffect, useRef } from "react";
import {
  type GeoJSONSource,
  LngLatBounds,
  Map as MLMap,
  type MapMouseEvent,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  HIDE_MAP_LABELS,
  MAP_STYLE_URL,
  TORONTO_BOUNDS,
  TORONTO_MAX_BOUNDS,
} from "@/lib/config";
import type { LatLng } from "@/lib/types";

interface Props {
  guess: LatLng | null;
  /** Set to show the true location (reveal phase). */
  answer?: LatLng | null;
  /** Called when the player taps the map; omit to make the map read-only. */
  onGuess?: (point: LatLng) => void;
}

const LINE_SOURCE = "guess-line";

// See scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

function makeDot(className: string) {
  const el = document.createElement("div");
  el.className = className;
  return el;
}

export default function GameMap({ guess, answer, onGuess }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const guessMarker = useRef<Marker | null>(null);
  const answerMarker = useRef<Marker | null>(null);
  const onGuessRef = useRef(onGuess);

  useEffect(() => {
    onGuessRef.current = onGuess;
  }, [onGuess]);

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    const m = new MLMap({
      container: container.current,
      style: MAP_STYLE_URL,
      bounds: TORONTO_BOUNDS,
      maxBounds: TORONTO_MAX_BOUNDS,
      fitBoundsOptions: { padding: 16 },
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new NavigationControl({ showCompass: false }), "top-right");

    m.on("load", () => {
      if (HIDE_MAP_LABELS) {
        for (const layer of m.getStyle().layers ?? []) {
          if (layer.type === "symbol") m.setLayoutProperty(layer.id, "visibility", "none");
        }
      }
      m.addSource(LINE_SOURCE, {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      m.addLayer({
        id: LINE_SOURCE,
        type: "line",
        source: LINE_SOURCE,
        paint: { "line-color": "#da291c", "line-width": 2, "line-dasharray": [2, 2] },
      });
    });

    m.on("click", (e: MapMouseEvent) => onGuessRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Guess marker.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!guess) {
      guessMarker.current?.remove();
      guessMarker.current = null;
      return;
    }
    guessMarker.current ??= new Marker({ element: makeDot("pin pin--guess") });
    guessMarker.current.setLngLat([guess.lng, guess.lat]).addTo(m);
  }, [guess]);

  // Answer marker, connecting line and framing.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const setLine = (coords: [number, number][]) => {
      const src = m.getSource(LINE_SOURCE) as GeoJSONSource | undefined;
      src?.setData({
        type: "FeatureCollection",
        features: coords.length
          ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } }]
          : [],
      });
    };

    if (!answer) {
      answerMarker.current?.remove();
      answerMarker.current = null;
      setLine([]);
      return;
    }
    answerMarker.current ??= new Marker({ element: makeDot("pin pin--answer") });
    answerMarker.current.setLngLat([answer.lng, answer.lat]).addTo(m);

    if (guess) {
      setLine([
        [guess.lng, guess.lat],
        [answer.lng, answer.lat],
      ]);
      const bounds = new LngLatBounds()
        .extend([guess.lng, guess.lat])
        .extend([answer.lng, answer.lat]);
      m.fitBounds(bounds, { padding: 80, maxZoom: 15, duration: 800 });
    } else {
      m.flyTo({ center: [answer.lng, answer.lat], zoom: 14 });
    }
  }, [answer, guess]);

  return <div ref={container} className="map" aria-label="Map of Toronto" />;
}
