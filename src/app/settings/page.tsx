import type { Metadata } from "next";
import SettingsPanel from "@/components/SettingsPanel";

export const metadata: Metadata = { title: "Settings · Pinpoint Toronto" };

export default function Page() {
  return (
    <main className="home">
      <SettingsPanel />
    </main>
  );
}
