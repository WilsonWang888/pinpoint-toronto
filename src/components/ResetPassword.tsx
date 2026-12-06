"use client";

import Link from "next/link";
import { useState } from "react";
import { backendConfigured, useSession } from "@/lib/backend";
import PasswordForm from "./PasswordForm";

/** Where the "reset your password" email lands. The link signs you in, then you pick a new password. */
export default function ResetPassword() {
  const session = useSession();
  const [done, setDone] = useState(false);

  return (
    <section className="panel">
      <h1 className="page-title">Reset password</h1>
      {!backendConfigured ? (
        <p className="muted">Accounts are turned off on this copy of the game.</p>
      ) : session === undefined ? (
        <p className="muted">Checking your reset link…</p>
      ) : done ? (
        <>
          <p>✅ Password updated. You&apos;re signed in as <b>{session?.email}</b>.</p>
          <Link href="/" className="btn">Play</Link>
        </>
      ) : session ? (
        <>
          <p>Choose a new password for <b>{session.email}</b>.</p>
          <PasswordForm onDone={() => setDone(true)} />
        </>
      ) : (
        <>
          <p>This reset link has expired or was already used.</p>
          <Link href="/friends" className="link">Ask for a new one</Link>
        </>
      )}
      <Link href="/" className="link">Home</Link>
    </section>
  );
}
