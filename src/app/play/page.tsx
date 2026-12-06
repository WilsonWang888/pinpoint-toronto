import type { Metadata } from "next";
import { Suspense } from "react";
import Game from "@/components/Game";

export const metadata: Metadata = { title: "Play · Pinpoint Toronto" };

export default function PlayPage() {
  return (
    <main className="play">
      <h1 className="sr-only">Pinpoint Toronto: today&apos;s puzzle</h1>
      {/* Game reads ?date= (archive) with useSearchParams. */}
      <Suspense fallback={<div className="map map--loading">Loading puzzle…</div>}>
        <Game />
      </Suspense>
    </main>
  );
}
