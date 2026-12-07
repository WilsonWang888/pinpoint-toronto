"use client";

import { useState } from "react";
import { useDialog } from "@/lib/useDialog";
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
          <span className="clue-zoom" aria-hidden>
            ⤢ Enlarge
          </span>
        </button>
      ) : (
        <div className="clue-photo clue-photo--placeholder" aria-hidden>
          No photo
        </div>
      )}
      <h2>{prompt}</h2>
      {open && img && <Lightbox place={place} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Lightbox({ place, onClose }: { place: Place; onClose: () => void }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div ref={ref} tabIndex={-1} className="lightbox" role="dialog" aria-modal aria-label="Photo clue" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={place.image!.src} alt="Photo clue, enlarged" />
      <PhotoCredit place={place} />
      <button className="btn btn--ghost">Close</button>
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
