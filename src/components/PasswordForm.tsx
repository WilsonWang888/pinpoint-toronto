"use client";

import { useId, useState } from "react";
import { updatePassword } from "@/lib/backend";
import { MIN_PASSWORD } from "@/lib/backend/validate";

/** New password + confirm. Used by /reset-password and "Change password". */
export default function PasswordForm({ onDone, submitLabel = "Save new password" }: { onDone: () => void; submitLabel?: string }) {
  const id = useId();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("The passwords don't match.");
    setBusy(true);
    const err = await updatePassword(password);
    setBusy(false);
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="stack signin">
      <div className="field">
        <label htmlFor={`${id}-new`}>New password</label>
        <input id={`${id}-new`} type="password" required minLength={MIN_PASSWORD} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <small className="muted">At least {MIN_PASSWORD} characters.</small>
      </div>
      <div className="field">
        <label htmlFor={`${id}-confirm`}>Confirm new password</label>
        <input id={`${id}-confirm`} type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      </div>
      <button className="btn" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
