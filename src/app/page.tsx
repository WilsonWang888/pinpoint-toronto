import HomeStats from "@/components/HomeStats";

export default function Home() {
  return (
    <main className="home home--map">
      <div className="panel home-card">
        <HomeStats />
      </div>
      <p className="map-credit">
        Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
      </p>
    </main>
  );
}
