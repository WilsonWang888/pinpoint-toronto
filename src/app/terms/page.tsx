import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms · Pinpoint Toronto" };

export default function Terms() {
  return (
    <main className="home">
      <article className="panel panel--wide prose">
        <h1 className="page-title">Terms</h1>
        <p className="muted">Last updated December 2026.</p>
        <p>Pinpoint Toronto is a free game made for fun. By playing, you agree to the following.</p>
        <ul>
          <li>The game is provided as is. We try to keep places accurate, but locations, write-ups and opening status can be wrong or out of date. Don&apos;t rely on it for directions.</li>
          <li>Be nice. Display names must not be offensive or impersonate someone. We may remove accounts that break this.</li>
          <li>Don&apos;t cheat the leaderboards or try to break the service.</li>
          <li>Photos belong to their photographers and are used under their licences (see Credits). Map data © OpenStreetMap contributors.</li>
          <li>We may change or stop the game at any time.</li>
        </ul>
        <Link href="/" className="link">Home</Link>
      </article>
    </main>
  );
}
