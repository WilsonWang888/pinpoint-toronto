import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MAX_DAILY_SCORE } from "@/lib/config";
import { scoreEmoji, titleForScore } from "@/lib/scoring";
import { decodeResult } from "@/lib/share";

export async function generateMetadata({ params }: PageProps<"/r/[code]">): Promise<Metadata> {
  const { code } = await params;
  const r = decodeResult(code);
  if (!r) return { title: "Pinpoint Toronto" };
  const total = r.scores.reduce((a, b) => a + b, 0);
  const title = `${total}/${MAX_DAILY_SCORE} on Pinpoint Toronto #${r.number}`;
  return { title, openGraph: { title, description: "Can you beat it? A daily Toronto geography game." } };
}

export default function SharedResultPage({ params }: PageProps<"/r/[code]">) {
  return (
    <main className="home">
      <Suspense fallback={<section className="panel"><p className="muted">Loading…</p></section>}>
        <SharedResult params={params} />
      </Suspense>
    </main>
  );
}

async function SharedResult({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = decodeResult(code);
  const total = r ? r.scores.reduce((a, b) => a + b, 0) : 0;
  return (
      <section className="panel">
        <h1 className="logo">
          Pinpoint <span>Toronto</span>
        </h1>
        {r ? (
          <>
            <p className="eyebrow">Puzzle #{r.number}</p>
            <p className="score-big">
              {total}
              <span>/{MAX_DAILY_SCORE}</span>
            </p>
            <p className="tier">{titleForScore(total)}</p>
            <p className="squares">{r.scores.map(scoreEmoji).join("")}</p>
            <p>Think you know Toronto better?</p>
          </>
        ) : (
          <p>This result link doesn&apos;t look right.</p>
        )}
        <Link href="/play" className="btn btn--big">
          Play today
        </Link>
      </section>
  );
}
