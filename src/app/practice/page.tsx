import type { Metadata } from "next";
import Practice from "@/components/Practice";

export const metadata: Metadata = { title: "Practice · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="play">
      <Practice />
    </main>
  );
}
