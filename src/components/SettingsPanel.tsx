"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CONTACT_EMAIL } from "@/lib/config";
import { type Theme, useSettings } from "@/lib/settings";
import { playSfx } from "@/lib/sound";
import HowToPlay from "./HowToPlay";
import ReportDialog from "./ReportDialog";
import { track } from "@/lib/analytics";
import DataControls from "./DataControls";
import { isAdmin, useSession } from "@/lib/backend";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

/** Only shown to admins. */
function AdminLink() {
  const session = useSession();
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (session) isAdmin().then(setAdmin);
  }, [session]);
  return admin && session ? <Link href="/admin" className="btn btn--quiet">Admin</Link> : null;
}

export default function SettingsPanel() {
  const { settings, update } = useSettings();
  const [tutorial, setTutorial] = useState(false);
  const [report, setReport] = useState(false);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only check
    setStandalone(matchMedia("(display-mode: standalone)").matches);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  return (
    <section className="panel">
      <h1 className="page-title">Settings</h1>

      <div className="setting">
        <span>Theme</span>
        <div className="chips">
          {(["system", "light", "dark"] as Theme[]).map((t) => (
            <button key={t} className={`chip ${settings.theme === t ? "chip--on" : ""}`} aria-pressed={settings.theme === t} onClick={() => update({ theme: t })}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <label className="setting">
        <span>Sound effects</span>
        <input
          type="checkbox"
          checked={settings.sound}
          onChange={(e) => {
            update({ sound: e.target.checked });
            playSfx("pin", e.target.checked);
          }}
        />
      </label>

      <label className="setting">
        <span>Map zoom speed</span>
        <input
          type="range"
          min={0.5}
          max={2}
          step={0.25}
          value={settings.zoomSpeed}
          onChange={(e) => update({ zoomSpeed: Number(e.target.value) })}
        />
        <small className="muted">{settings.zoomSpeed}×</small>
      </label>

      <div className="setting">
        <span>Add to home screen</span>
        {standalone ? (
          <small className="muted">Installed ✓</small>
        ) : install ? (
          <button className="btn btn--ghost" onClick={() => install.prompt()}>Install</button>
        ) : (
          <small className="muted">iPhone: Share → Add to Home Screen</small>
        )}
      </div>

      <DataControls />

      <div className="link-list">
        <button className="btn btn--quiet" onClick={() => { setTutorial(true); track("tutorial_open"); }}>How to play</button>
        <button className="btn btn--quiet" onClick={() => setReport(true)}>Report a problem</button>
        <Link href="/credits" className="btn btn--quiet">Photo &amp; map credits</Link>
        <Link href="/privacy" className="btn btn--quiet">Privacy</Link>
        <Link href="/terms" className="btn btn--quiet">Terms</Link>
        <AdminLink />
        {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn--quiet">Contact</a>}
      </div>
      {tutorial && <HowToPlay onClose={() => setTutorial(false)} />}
      {report && <ReportDialog onClose={() => setReport(false)} />}
    </section>
  );
}
