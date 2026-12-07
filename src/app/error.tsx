"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportError } from "@/lib/errors";

/** Shown when a page crashes. The rest of the site keeps working. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error, "route");
  }, [error]);

  return (
    <main className="home">
      <section className="panel" role="alert">
        <h1 className="page-title">Something went wrong</h1>
        <p>Sorry, this page hit an error. It&apos;s been reported. Your scores and streak are safe.</p>
        <div className="row-center">
          <button className="btn" onClick={reset}>Try again</button>
          <Link href="/" className="btn btn--ghost">Home</Link>
        </div>
      </section>
    </main>
  );
}
