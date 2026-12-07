import HomeStats from "@/components/HomeStats";

export default function Home() {
  return (
    <main className="home">
      <div className="panel">
        <h1 className="hero-title">How well do you know the 6ix?</h1>
        <p className="tagline">Five places. One map. A new puzzle every day at midnight.</p>
        <HomeStats />
      </div>
    </main>
  );
}
