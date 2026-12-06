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
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b1f3a", fontFamily: "system-ui, sans-serif" }}>
        <main role="alert" style={{ background: "#f6f1e7", color: "#1b1b1b", borderRadius: 14, padding: "2rem", maxWidth: 360, textAlign: "center" }}>
          <h1 style={{ marginTop: 0, color: "#0b1f3a" }}>Something went wrong</h1>
          <p>Pinpoint Toronto hit an error. It&apos;s been reported. Your scores and streak are safe.</p>
          <button
            onClick={reset}
            style={{ background: "#da291c", color: "#fff", border: 0, borderRadius: 999, padding: "0.7rem 1.4rem", fontWeight: 700, cursor: "pointer" }}
          >
            Try again
          </button>
          {" "}
          {/* A full reload, in case the app itself is broken. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" style={{ color: "#13305a", fontWeight: 600, marginLeft: "1rem" }}>Home</a>
        </main>
      </body>
    </html>
  );
}
