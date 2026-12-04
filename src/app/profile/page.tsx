import type { Metadata } from "next";
import Profile from "@/components/Profile";

export const metadata: Metadata = { title: "Stats & badges · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="home">
      <Profile />
    </main>
  );
}
