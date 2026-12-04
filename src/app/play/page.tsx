import type { Metadata } from "next";
import Game from "@/components/Game";

export const metadata: Metadata = { title: "Play · Pinpoint Toronto" };

export default function PlayPage() {
  return (
    <main className="play">
      <Game />
    </main>
  );
}
