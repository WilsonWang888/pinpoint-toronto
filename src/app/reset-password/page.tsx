import type { Metadata } from "next";
import ResetPassword from "@/components/ResetPassword";

export const metadata: Metadata = { title: "Reset password · Pinpoint Toronto", robots: { index: false } };

export default function Page() {
  return (
    <main className="home">
      <ResetPassword />
    </main>
  );
}
