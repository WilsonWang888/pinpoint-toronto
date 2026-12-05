"use client";

import Link from "next/link";
import { backendConfigured, backendMode, signOut, useSession } from "@/lib/backend";
import SignInForm from "./SignInForm";

/** Account status for the stats page: sign in to save your streak. */
export default function AccountCard() {
  const session = useSession();
  if (!backendConfigured || session === undefined) return null;
  return (
    <div className="card account-card">
      {session ? (
        <>
          <p>
            ✅ Signed in as <b>{session.email}</b>. Your streak and history are saved to your account
            {backendMode === "demo" && " (demo)"}.
          </p>
          <div className="row-center">
            <Link href="/friends" className="link">Friends &amp; leaderboards</Link>
            <button className="linkish" onClick={() => signOut()}>Sign out</button>
          </div>
        </>
      ) : (
        <>
          <p>
            <b>Sign in to save your streak</b> across devices, add friends and see friend leaderboards.
          </p>
          <SignInForm compact />
        </>
      )}
    </div>
  );
}
