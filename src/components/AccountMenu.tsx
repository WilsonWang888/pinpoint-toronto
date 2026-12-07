"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { backendConfigured, getProfile, isAdmin, signOut, useSession } from "@/lib/backend";

/**
 * The header's account button ("Sign in" or your name) with a vertical list
 * underneath: sign in, friends, stats, badges, settings. Works signed out
 * too, since stats, badges and settings are saved in the browser.
 */
export default function AccountMenu({ pathname }: { pathname: string | null }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!session) return;
    getProfile().then((p) => setName(p?.username ? `@${p.username}` : p?.display_name || session.email));
    isAdmin().then(setAdmin);
  }, [session]);

  // Close on navigation, outside click and Escape.
  useEffect(() => {
    setOpen(false); // eslint-disable-line react-hooks/set-state-in-effect -- route changed
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const signedIn = !!session;
  const label = signedIn ? name ?? "Account" : backendConfigured ? "Sign in" : "Menu";
  const current = (href: string) => (pathname === href ? "page" : undefined);

  return (
    <div className="account-menu" ref={wrap}>
      <button
        ref={button}
        className="account-button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden className="account-avatar">{signedIn && name ? name.replace("@", "")[0].toUpperCase() : "👤"}</span>
        <span className="account-label">{session === undefined ? "…" : label}</span>
        <span aria-hidden className="account-caret">▾</span>
      </button>
      <ul id={listId} className="account-list" hidden={!open}>
        {backendConfigured && !signedIn && (
          <li>
            <Link href="/friends" className="account-list-signin">Sign in or create an account</Link>
          </li>
        )}
        {signedIn && <li className="account-list-who">Signed in as <b>{session.email}</b></li>}
        <li><Link href="/friends" aria-current={current("/friends")}>👥 Friends</Link></li>
        <li><Link href="/profile" aria-current={current("/profile")}>📊 Stats</Link></li>
        <li><Link href="/profile#badges">🏅 Badges</Link></li>
        <li><Link href="/settings" aria-current={current("/settings")}>⚙️ Settings</Link></li>
        {admin && signedIn && <li><Link href="/admin" aria-current={current("/admin")}>🛠️ Admin</Link></li>}
        {signedIn && (
          <li>
            <button className="account-list-signout" onClick={() => { setOpen(false); void signOut(); }}>
              Sign out
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}
