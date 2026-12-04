import type { Metadata } from "next";
import Friends from "@/components/Friends";

export const metadata: Metadata = { title: "Friends · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="home">
      <Friends />
    </main>
  );
}
