"use client";

import Link from "next/link";
import { useState } from "react";
import { backendConfigured, backendMode, signOut, useSession } from "@/lib/backend";
import PasswordForm from "./PasswordForm";
import SignInForm from "./SignInForm";

/** Account status for the stats page: sign in to save your streak. */
export default function AccountCard() {
  const session = useSession();
  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);
  if (!backendConfigured || session === undefined) return null;
  return (
    <div className="card account-card">
      {session ? (
        <>
          <p>
            ✅ Signed in as <b>{session.email}</b>. Your streak and history are saved to your account
            {backendMode === "demo" && " (demo)"}.
          </p>
          {changing && (
            <PasswordForm
              submitLabel="Save password"
              onDone={() => {
                setChanging(false);
                setChanged(true);
              }}
            />
          )}
          {changed && <p className="muted" role="status">Password saved.</p>}
          <div className="row-center">
            <Link href="/friends" className="btn btn--ghost btn--small">Friends &amp; leaderboards</Link>
            <button className="btn btn--ghost btn--small" onClick={() => setChanging((v) => !v)}>
              {changing ? "Cancel" : "Set or change password"}
            </button>
            <button className="btn btn--ghost btn--small" onClick={() => signOut()}>Sign out</button>
          </div>
        </>
      ) : (
        <>
          <p>
            <b>Sign in to save your streak</b> across devices, add friends and see friend leaderboards.
          </p>
          <SignInForm />
        </>
      )}
    </div>
  );
}
