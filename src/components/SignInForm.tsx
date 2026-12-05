"use client";

import { useState } from "react";
import { backendMode, completeDemoSignIn, sendMagicLink } from "@/lib/backend";

/** Email magic-link sign-in. In demo mode the "email" is a button on screen. */
export default function SignInForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const err = await sendMagicLink(email);
    setError(err);
    setState(err ? "idle" : "sent");
  }

  if (state === "sent") {
    return backendMode === "demo" ? (
      <div className="signin-sent">
        <p>
          📬 <b>Demo mode:</b> on the real site we&apos;d email a sign-in link to <b>{email}</b>.
        </p>
        <button className="btn" onClick={() => completeDemoSignIn()}>
          Open the sign-in link
        </button>
        <button className="linkish" onClick={() => setState("idle")}>Use a different email</button>
      </div>
    ) : (
      <div className="signin-sent">
        <p>
          📬 Check <b>{email}</b> for a sign-in link. You can close this tab; the link signs you in.
        </p>
        <button className="linkish" onClick={() => setState("idle")}>Use a different email</button>
      </div>
    );
  }

  return (
    <form onSubmit={send} className={compact ? "row" : "stack"}>
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        autoComplete="email"
        aria-label="Email address"
      />
      <button className="btn" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : compact ? "Sign in" : "Email me a sign-in link"}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
