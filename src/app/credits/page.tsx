import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/config";
import { PLACES } from "@/data/places";

export const metadata: Metadata = { title: "Credits · Pinpoint Toronto" };

export default function Credits() {
  const withPhotos = PLACES.filter((p) => p.image).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <main className="home">
      <article className="panel panel--wide prose">
        <h1 className="page-title">Credits</h1>
        <h2>Map</h2>
        <p>
          Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, available
          under the Open Database Licence. Map tiles by <a href="https://openfreemap.org/">OpenFreeMap</a> using{" "}
          <a href="https://openmaptiles.org/">OpenMapTiles</a>. Rendered with{" "}
          <a href="https://maplibre.org/">MapLibre GL JS</a>.
        </p>
        <h2>Places</h2>
        <p>
          Locations come from <a href="https://www.wikipedia.org/">Wikipedia</a>,{" "}
          <a href="https://www.wikidata.org/">Wikidata</a> (CC0) and OpenStreetMap via{" "}
          <a href="https://nominatim.org/">Nominatim</a> and the <a href="https://wiki.openstreetmap.org/wiki/API_v0.6">OSM API</a>.
          Park outlines are from OpenStreetMap. Neighbourhood outlines are based on{" "}
          <a href="https://open.toronto.ca/dataset/neighbourhoods/">City of Toronto neighbourhoods</a> (contains
          information licensed under the Open Government Licence – Toronto), OpenStreetMap boundaries, and
          outlines drawn along each area&apos;s main streets.
        </p>
        <h2>Photos</h2>
        <p>
          Photo clues are from <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, used under the
          licences listed below. Thank you to every photographer.
        </p>
        <ul className="credits-list">
          {withPhotos.map((p) => (
            <li key={p.id}>
              <b>{p.name}</b> <small className="muted">({CATEGORY_LABELS[p.category]})</small>
              <br />
              {p.image!.sourceUrl ? <a href={p.image!.sourceUrl}>{p.image!.credit || "Unknown"}</a> : p.image!.credit}
              {p.image!.license && (
                <>
                  {" · "}
                  {p.image!.licenseUrl ? <a href={p.image!.licenseUrl}>{p.image!.license}</a> : p.image!.license}
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="muted">
          Inspired by <a href="https://pinpointsf.com/">Pinpoint SF</a>. Pinpoint Toronto is an independent fan
          project and isn&apos;t affiliated with it.
        </p>
        <Link href="/" className="link">Home</Link>
      </article>
    </main>
  );
}
