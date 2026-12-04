import type { Metadata } from "next";
import Archive from "@/components/Archive";

export const metadata: Metadata = { title: "Archive · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="home">
      <Archive />
    </main>
  );
}
