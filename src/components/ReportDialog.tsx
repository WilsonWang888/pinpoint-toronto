"use client";

import { useState } from "react";
import { CONTACT_EMAIL } from "@/lib/config";
import { submitReport } from "@/lib/backend";
import { useDialog } from "@/lib/useDialog";
import { track } from "@/lib/analytics";

const MAX = 400;

export default function ReportDialog({ placeId, onClose }: { placeId?: string; onClose: () => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const ref = useDialog<HTMLDivElement>(onClose);

  async function send() {
    setState("sending");
    const ok = await submitReport({ placeId, message: text.trim(), page: window.location.pathname });
    setState(ok ? "sent" : "error");
    if (ok) track("report_sent", { has_place: !!placeId });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div ref={ref} tabIndex={-1} className="modal" role="dialog" aria-modal aria-labelledby="report-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="report-title">Report a problem</h2>
        {state === "sent" ? (
          <p role="status">Thanks! We&apos;ll take a look.</p>
        ) : (
          <>
            <p className="muted">Wrong location, outdated info, a closed restaurant, a bug? Tell us.</p>
            <textarea
              aria-label="What's wrong?"
              value={text}
              maxLength={MAX}
              rows={5}
              onChange={(e) => setText(e.target.value)}
              placeholder="What's wrong?"
              autoFocus
            />
            <div className="row-between">
              <small className="muted">{MAX - text.length} characters left</small>
              <button className="btn" disabled={!text.trim() || state === "sending"} onClick={send}>
                {state === "sending" ? "Sending…" : "Send"}
              </button>
            </div>
            {state === "error" && (
              <p className="error" role="alert">
                Couldn&apos;t send right now.
                {CONTACT_EMAIL && (
                  <>
                    {" "}
                    You can email{" "}
                    <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Pinpoint Toronto report")}&body=${encodeURIComponent(`${placeId ?? ""}\n\n${text}`)}`}>
                      {CONTACT_EMAIL}
                    </a>{" "}
                    instead.
                  </>
                )}
              </p>
            )}
          </>
        )}
        <button className="btn btn--ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
