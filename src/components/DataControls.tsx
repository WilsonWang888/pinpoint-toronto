"use client";

import { useState } from "react";
import { backendConfigured, deleteAccount, exportAccount, useSession } from "@/lib/backend";
import { track } from "@/lib/analytics";
import { useSettings } from "@/lib/settings";
import { clearState, loadState } from "@/lib/storage";

/** Settings → Your data: download everything, delete your account, erase this device. */
export default function DataControls() {
  const session = useSession();
  const { settings, update } = useSettings();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<null | "account" | "device">(null);
  const [typed, setTyped] = useState("");
  const [eraseLocal, setEraseLocal] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    const account = session ? await exportAccount() : null;
    const data = {
      exportedAt: new Date().toISOString(),
      site: "Pinpoint Toronto",
      account,
      thisDevice: { history: loadState(), settings },
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pinpoint-toronto-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setBusy(false);
    track("data_export", { signed_in: !!session });
  }

  async function removeAccount() {
    setBusy(true);
    setError(null);
    const err = await deleteAccount();
    setBusy(false);
    if (err) return setError(err);
    track("account_delete");
    if (eraseLocal) clearState();
    setConfirming(null);
    setMsg(eraseLocal ? "Your account and the game history on this device have been deleted." : "Your account has been deleted.");
  }

  function eraseDevice() {
    clearState();
    setConfirming(null);
    setMsg("Game history, streaks and badges on this device have been erased.");
  }

  return (
    <div className="data-controls">
      <h2 className="section-title">Your data</h2>

      <label className="setting">
        <span>
          Share anonymous usage stats
          <small className="muted setting-hint">Which features get used, so we can improve the game. Never sold or shared.</small>
        </span>
        <input type="checkbox" checked={settings.analytics} onChange={(e) => update({ analytics: e.target.checked })} />
      </label>

      <div className="row-center">
        <button className="btn btn--ghost btn--small" onClick={download} disabled={busy}>
          Download my data
        </button>
        {session && backendConfigured ? (
          <button className="btn btn--ghost btn--small btn--danger" onClick={() => { setConfirming("account"); setTyped(""); }}>
            Delete my account
          </button>
        ) : (
          <button className="btn btn--ghost btn--small btn--danger" onClick={() => setConfirming("device")}>
            Erase data on this device
          </button>
        )}
      </div>

      {confirming === "account" && session && (
        <div className="danger-zone" role="group" aria-labelledby="delete-title">
          <p id="delete-title">
            <b>Delete your account?</b> This permanently removes your sign-in ({session.email}), username, friends and
            the scores saved to your account. It can&apos;t be undone.
          </p>
          <label className="check">
            <input type="checkbox" checked={eraseLocal} onChange={(e) => setEraseLocal(e.target.checked)} />
            Also erase the game history saved in this browser
          </label>
          <label className="field">
            <span>Type <b>delete</b> to confirm</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
          <div className="row-center">
            <button className="btn btn--danger" disabled={busy || typed.trim().toLowerCase() !== "delete"} onClick={removeAccount}>
              {busy ? "Deleting…" : "Permanently delete account"}
            </button>
            <button className="btn btn--ghost btn--small" onClick={() => setConfirming(null)}>Cancel</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      )}

      {confirming === "device" && (
        <div className="danger-zone">
          <p>
            <b>Erase this device&apos;s data?</b> Your game history, streak and badges in this browser will be deleted.
            It can&apos;t be undone.
          </p>
          <div className="row-center">
            <button className="btn btn--danger" onClick={eraseDevice}>Erase</button>
            <button className="btn btn--ghost btn--small" onClick={() => setConfirming(null)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="muted" role="status">{msg}</p>}
    </div>
  );
}
