"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { backendConfigured, getProfile, useSession } from "@/lib/backend";

/** "👤 Sign in" or "👤 Maya" for the home screen. */
export default function AccountChip() {
  const session = useSession();
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!session) return;
    getProfile().then((p) => setName(p?.display_name || session.email));
  }, [session]);
  if (!backendConfigured || session === undefined) return <span className="account-chip" />;
  return (
    <Link href={session ? "/profile" : "/friends"} className="account-chip">
      👤 {session ? name ?? "…" : "Sign in"}
    </Link>
  );
}
