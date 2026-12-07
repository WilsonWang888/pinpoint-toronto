"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errors";

/** Last resort when the root layout itself fails (replaces the whole page, so no shared CSS). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error, "global");
  }, [error]);

  return (
    <html lang="en-CA">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#fff3e0", fontFamily: "system-ui, sans-serif" }}>
        <main role="alert" style={{ background: "#ffffff", color: "#1d1d1b", boxShadow: "0 14px 40px rgba(29,29,27,0.12)", borderRadius: 14, padding: "2rem", maxWidth: 360, textAlign: "center" }}>
          <h1 style={{ marginTop: 0, color: "#1d1d1b" }}>Something went wrong</h1>
          <p>Pinpoint Toronto hit an error. It&apos;s been reported. Your scores and streak are safe.</p>
          <button
            onClick={reset}
            style={{ background: "#1d1d1b", color: "#fff", border: 0, borderRadius: 999, padding: "0.7rem 1.4rem", fontWeight: 700, cursor: "pointer" }}
          >
            Try again
          </button>
          {" "}
          {/* A full reload, in case the app itself is broken. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" style={{ color: "#b3170f", fontWeight: 600, marginLeft: "1rem" }}>Home</a>
        </main>
      </body>
    </html>
  );
}
