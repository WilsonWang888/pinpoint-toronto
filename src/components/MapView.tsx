"use client";

import { Component, type ReactNode, useEffect, useRef, useState } from "react";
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
  MAP_STYLE_URL_DARK,
  TORONTO_BOUNDS,
  TORONTO_MAX_BOUNDS,
} from "@/lib/config";
import { reportError } from "@/lib/errors";
import { applyMapTheme } from "@/lib/mapTheme";
import { useSettings } from "@/lib/settings";
import type { LatLng, Polygon } from "@/lib/types";

// See scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

export interface MapMarker {
  id: string;
  at: LatLng;
  /** CSS class for the dot, e.g. "pin pin--guess". */
  className: string;
  label?: string;
  onClick?: () => void;
}

interface Props {
  markers?: MapMarker[];
  /** Dashed lines, e.g. guess → answer. */
  lines?: [LatLng, LatLng][];
  /** Outlines to highlight (parks). */
  shapes?: Polygon[];
  /** Points to frame. Omit to show all of Toronto. */
  fitTo?: LatLng[];
  /** Called when the player taps the map; omit to make it read-only. */
  onPick?: (point: LatLng) => void;
  /** Keep street/place labels visible (explore mode). */
  showLabels?: boolean;
  className?: string;
}

const LINES = "pp-lines";
const SHAPES = "pp-shapes";
const empty = { type: "FeatureCollection" as const, features: [] };

function makeEl(m: MapMarker) {
  const el = document.createElement(m.onClick ? "button" : "div");
  el.className = m.className;
  if (m.label) {
    el.title = m.label;
    el.setAttribute("aria-label", m.label);
  }
  if (m.onClick) {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      m.onClick?.();
    });
  }
  return el;
}

/** Remounts when the theme changes so the base style can switch. */
export default function MapView(props: Props) {
  const { dark } = useSettings();
  return (
    <MapErrorBoundary className={props.className}>
      <MapInner key={dark ? "dark" : "light"} {...props} dark={dark} />
    </MapErrorBoundary>
  );
}

/** If the map can't start (no WebGL, blocked worker), show a message instead of breaking the page. */
class MapErrorBoundary extends Component<{ children: ReactNode; className?: string }, { failed: boolean; attempt: number }> {
  state = { failed: false, attempt: 0 };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    reportError(error, "map");
  }
  render() {
    if (!this.state.failed) return <div key={this.state.attempt} style={{ display: "contents" }}>{this.props.children}</div>;
    return (
      <div className={`${this.props.className ?? "map"} map--loading map--failed`} role="alert">
        <p>There was an error loading the map.</p>
        <button className="btn btn--ghost btn--small" onClick={() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }))}>
          Try again
        </button>
      </div>
    );
  }
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const PICK_LABEL =
  "Map of Toronto. Use the arrow keys to move and plus or minus to zoom, then press Enter to place your guess at the centre of the map.";

function MapInner({ markers = [], lines = [], shapes = [], fitTo, onPick, showLabels, className, dark }: Props & { dark: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markerRefs = useRef<Marker[]>([]);
  const onPickRef = useRef(onPick);
  const [ready, setReady] = useState(false);
  const { settings } = useSettings();

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!container.current) return;
    const m = new MLMap({
      container: container.current,
      style: dark ? MAP_STYLE_URL_DARK : MAP_STYLE_URL,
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
      applyMapTheme(m, dark);
      if (HIDE_MAP_LABELS && !showLabels) {
        for (const layer of m.getStyle().layers ?? []) {
          if (layer.type === "symbol") m.setLayoutProperty(layer.id, "visibility", "none");
        }
      }
      m.addSource(SHAPES, { type: "geojson", data: empty });
      m.addLayer({ id: `${SHAPES}-fill`, type: "fill", source: SHAPES, paint: { "fill-color": dark ? "#ffb020" : "#c8102e", "fill-opacity": 0.15 } });
      m.addLayer({ id: `${SHAPES}-line`, type: "line", source: SHAPES, paint: { "line-color": dark ? "#ffb020" : "#c8102e", "line-width": 2 } });
      m.addSource(LINES, { type: "geojson", data: empty });
      m.addLayer({
        id: LINES,
        type: "line",
        source: LINES,
        paint: { "line-color": dark ? "#ffb020" : "#1d1d1b", "line-width": 2, "line-dasharray": [2, 2] },
      });
      setReady(true);
    });

    m.on("click", (e: MapMouseEvent) => onPickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    // Keyboard play: arrows/+/- are MapLibre's; Enter or Space drops the pin at the centre.
    const canvas = m.getCanvas();
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && onPickRef.current) {
        e.preventDefault();
        const c = m.getCenter();
        onPickRef.current({ lat: c.lat, lng: c.lng });
      }
    };
    canvas.addEventListener("keydown", onKey);
    mapRef.current = m;
    // The map shrinks when the reveal panel opens; keep the canvas in sync.
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(container.current);
    return () => {
      ro.disconnect();
      canvas.removeEventListener("keydown", onKey);
      m.remove();
      mapRef.current = null;
      // Next.js keeps a page alive (hidden) after you navigate away and re-runs this
      // effect when you come back, so state survives. The next map starts unloaded.
      setReady(false);
    };
    // Base map is created once per theme; overlays update below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Screen-reader label for the map canvas.
  const pickable = !!onPick;
  useEffect(() => {
    mapRef.current?.getCanvas().setAttribute("aria-label", pickable ? PICK_LABEL : "Map of Toronto");
    // classList, not className: MapLibre adds its own classes to the container.
    container.current?.classList.toggle("map--pickable", pickable);
  }, [pickable]);

  // Zoom speed (MapLibre defaults: wheel 1/450, trackpad 1/100).
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    m.scrollZoom.setWheelZoomRate((1 / 450) * settings.zoomSpeed);
    m.scrollZoom.setZoomRate((1 / 100) * settings.zoomSpeed);
  }, [settings.zoomSpeed, ready]);

  // Markers.
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    markerRefs.current.forEach((mk) => mk.remove());
    markerRefs.current = markers.map((mk) =>
      new Marker({ element: makeEl(mk) }).setLngLat([mk.at.lng, mk.at.lat]).addTo(m),
    );
  }, [markers]);

  // Lines and shapes.
  useEffect(() => {
    const m = mapRef.current;
    const lineSource = m?.getSource(LINES) as GeoJSONSource | undefined;
    const shapeSource = m?.getSource(SHAPES) as GeoJSONSource | undefined;
    if (!ready || !lineSource || !shapeSource) return;
    lineSource.setData({
      type: "FeatureCollection",
      features: lines.map(([a, b]) => ({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
      })),
    });
    shapeSource.setData({
      type: "FeatureCollection",
      features: shapes.map((poly) => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: poly } })),
    });
  }, [lines, shapes, ready]);

  // Framing.
  const fitKey = fitTo?.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|") ?? "";
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !fitTo?.length) return;
    // Wait a frame so layout changes (reveal panel) settle before framing.
    const raf = requestAnimationFrame(() => {
      m.resize();
      if (fitTo.length === 1) {
        m.flyTo({ center: [fitTo[0].lng, fitTo[0].lat], zoom: 14, duration: reducedMotion() ? 0 : 800 });
        return;
      }
      const b = new LngLatBounds();
      fitTo.forEach((p) => b.extend([p.lng, p.lat]));
      m.fitBounds(b, { padding: 60, maxZoom: 15, duration: reducedMotion() ? 0 : 800 });
    });
    return () => cancelAnimationFrame(raf);
    // fitKey captures fitTo's contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  return (
    <div ref={container} className={className ?? "map"}>
      <div className="map-crosshair" aria-hidden />
    </div>
  );
}
