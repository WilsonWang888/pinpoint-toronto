import type { Metadata } from "next";
import Explore from "@/components/Explore";

export const metadata: Metadata = { title: "Explore · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="play">
      <Explore />
    </main>
  );
}
