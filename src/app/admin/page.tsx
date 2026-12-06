import type { Metadata } from "next";
import Admin from "@/components/Admin";

export const metadata: Metadata = { title: "Admin · Pinpoint Toronto", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="home">
      <Admin />
    </main>
  );
}
