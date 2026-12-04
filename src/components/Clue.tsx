"use client";

import { useState } from "react";
import type { Place } from "@/lib/types";

/** Photo clue with a tap-to-enlarge view that carries the photo credit. */
export default function Clue({ place, prompt }: { place: Place; prompt: string }) {
  const [open, setOpen] = useState(false);
  const img = place.image;
  return (
    <div className="clue">
      {img ? (
        <button className="clue-photo-btn" onClick={() => setOpen(true)} aria-label="Enlarge photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} alt="Photo clue" className="clue-photo" />
        </button>
      ) : (
        <div className="clue-photo clue-photo--placeholder" aria-hidden>
          No photo
        </div>
      )}
      <h2>{prompt}</h2>
      {open && img && (
        <div className="lightbox" role="dialog" aria-modal onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} alt="Photo clue, enlarged" />
          <PhotoCredit place={place} />
          <button className="btn btn--ghost">Close</button>
        </div>
      )}
    </div>
  );
}

export function PhotoCredit({ place }: { place: Place }) {
  const img = place.image;
  if (!img) return null;
  return (
    <p className="credit" onClick={(e) => e.stopPropagation()}>
      Photo: {img.sourceUrl ? <a href={img.sourceUrl} target="_blank" rel="noreferrer">{img.credit || "Wikimedia Commons"}</a> : img.credit}
      {img.license && (
        <>
          {" · "}
          {img.licenseUrl ? <a href={img.licenseUrl} target="_blank" rel="noreferrer">{img.license}</a> : img.license}
        </>
      )}
    </p>
  );
}
