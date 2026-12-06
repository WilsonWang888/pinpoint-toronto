"use client";

import { CATEGORY_LABELS, MAX_ROUND_SCORE, ROUND_ORDER } from "@/lib/config";
import { useDialog } from "@/lib/useDialog";

export default function HowToPlay({ onClose }: { onClose: () => void }) {
  const ref = useDialog<HTMLDivElement>(onClose);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="modal" role="dialog" aria-modal aria-labelledby="htp-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="htp-title">How to play</h2>
        <ol className="steps">
          <li>
            <b>Five places a day.</b> One of each: {ROUND_ORDER.map((c) => CATEGORY_LABELS[c]).join(", ")}.
          </li>
          <li>
            <b>Tap the map</b> where you think it is (or focus the map, move with the arrow keys and press
            Enter). The map has no labels, so you&apos;ll have to know your
            way around. Drag and zoom to adjust, then hit <i>Submit guess</i>.
          </li>
          <li>
            <b>Closer is better.</b> Up to {MAX_ROUND_SCORE} points a round. Anywhere inside a park or
            neighbourhood counts as a direct hit.
          </li>
          <li>
            <b>Come back tomorrow.</b> A new puzzle drops at midnight Toronto time. Keep your streak going,
            earn badges and compare with friends.
          </li>
        </ol>
        <p className="muted">Want to warm up? Practice mode lets you play any category as much as you like.</p>
        <button className="btn" onClick={onClose} autoFocus>
          Let&apos;s go
        </button>
      </div>
    </div>
  );
}
