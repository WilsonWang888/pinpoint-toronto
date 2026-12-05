import Link from "next/link";
import AccountChip from "@/components/AccountChip";
import HomeStats from "@/components/HomeStats";

export default function Home() {
  return (
    <main className="home">
      <div className="panel">
        <AccountChip />
        <h1 className="logo">
          Pinpoint <span>Toronto</span>
        </h1>
        <p className="tagline">Five places. One map. How well do you know the 6ix?</p>
        <HomeStats />
        <nav className="home-nav" aria-label="More">
          <Link href="/archive">📅 Archive</Link>
          <Link href="/practice">🎯 Practice</Link>
          <Link href="/explore">🗺️ Explore</Link>
          <Link href="/friends">👥 Friends</Link>
          <Link href="/profile">🏅 Stats &amp; badges</Link>
          <Link href="/settings">⚙️ Settings</Link>
        </nav>
      </div>
    </main>
  );
}
