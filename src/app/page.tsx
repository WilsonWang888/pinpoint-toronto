import HomeStats from "@/components/HomeStats";

export default function Home() {
  return (
    <main className="home">
      <div className="panel">
        <h1 className="logo">
          Pinpoint <span>Toronto</span>
        </h1>
        <p className="tagline">Five places. One map. How well do you know the 6ix?</p>
        <HomeStats />
        <ul className="rules">
          <li>Each day: a neighbourhood, a landmark, a park, a place to eat, and a cross street.</li>
          <li>Tap the map where you think it is. Closer means more points, up to 100 a round.</li>
          <li>A new puzzle drops at midnight Toronto time.</li>
        </ul>
      </div>
    </main>
  );
}
