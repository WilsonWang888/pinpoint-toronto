import type { Metadata } from "next";
import { Suspense } from "react";
import Friends from "@/components/Friends";

export const metadata: Metadata = { title: "Friends · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="home">
      <Suspense fallback={<section className="panel"><p className="muted">Loading…</p></section>}>
        <Friends />
      </Suspense>
    </main>
  );
}
