"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  addFriend,
  backendConfigured,
  getProfile,
  leaderboard,
  type LeaderboardRow,
  type Profile,
  removeFriend,
  signInWithEmail,
  signOut,
  syncAll,
  updateProfile,
  useSession,
} from "@/lib/backend";
import { badgeById } from "@/lib/badges";
import { MAX_DAILY_SCORE } from "@/lib/config";
import { puzzleNumberFor } from "@/lib/daily";
import { loadState } from "@/lib/storage";
import { useToday } from "@/lib/useToday";

export default function Friends() {
  const session = useSession();
  const today = useToday();

  if (!backendConfigured) {
    return (
      <section className="panel">
        <h1 className="page-title">Friends</h1>
        <p className="muted">
          Friends leaderboards need an account server, which isn&apos;t set up on this copy of the game yet.
          See <code>docs/SUPABASE.md</code>.
        </p>
        <Link href="/" className="link">Home</Link>
      </section>
    );
  }
  if (session === undefined || !today) return <section className="panel"><p className="muted">Loading…</p></section>;
  if (!session) return <SignIn />;
  return <Board today={today} />;
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const err = await signInWithEmail(email);
    setError(err);
    setState(err ? "idle" : "sent");
  }

  return (
    <section className="panel">
      <h1 className="page-title">Friends</h1>
      <p>Sign in to compare daily scores with friends. We&apos;ll email you a sign-in link, no password needed.</p>
      {state === "sent" ? (
        <p className="badge-pill">Check your email for the link.</p>
      ) : (
        <form onSubmit={send} className="stack">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          <button className="btn" disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Email me a link"}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      )}
      <Link href="/" className="link">Home</Link>
    </section>
  );
}

function Board({ today }: { today: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [name, setName] = useState("");

  const refresh = useCallback(async () => {
    const [p, r] = await Promise.all([getProfile(), leaderboard(today)]);
    setProfile(p);
    setName(p?.display_name ?? "");
    setRows(r);
  }, [today]);

  useEffect(() => {
    void syncAll(loadState()).then(refresh);
  }, [refresh]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const err = await addFriend(code);
    setMsg(err ?? "Friend added!");
    if (!err) {
      setCode("");
      void refresh();
    }
  }

  async function saveName() {
    await updateProfile({ display_name: name.trim().slice(0, 30) });
    void refresh();
  }

  return (
    <section className="panel">
      <h1 className="page-title">Friends</h1>
      <p className="eyebrow">Today · Puzzle #{puzzleNumberFor(today)}</p>
      <ol className="leaderboard">
        {rows.map((r, i) => {
          const b = r.badge ? badgeById(r.badge) : null;
          return (
            <li key={r.userId} className={r.isMe ? "me" : ""}>
              <span className="rank">{r.total !== null ? i + 1 : "–"}</span>
              <span className="who">
                {b && <span title={b.name}>{b.emoji} </span>}
                {r.name}
                {r.isMe && " (you)"}
              </span>
              <span className="pts">{r.total !== null ? `${r.total}/${MAX_DAILY_SCORE}` : "not yet"}</span>
              {!r.isMe && (
                <button className="linkish" onClick={() => removeFriend(r.userId).then(refresh)} aria-label={`Remove ${r.name}`}>
                  remove
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {profile && (
        <div className="card">
          <p>
            Your friend code: <b className="code">{profile.friend_code}</b>
          </p>
          <form onSubmit={add} className="row">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Friend's code" maxLength={6} />
            <button className="btn" disabled={code.trim().length < 6}>Add</button>
          </form>
          {msg && <p className="muted">{msg}</p>}
          <div className="row">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} aria-label="Display name" />
            <button className="btn btn--ghost" onClick={saveName}>Save name</button>
          </div>
        </div>
      )}
      <div className="row-center">
        <button className="linkish" onClick={() => signOut()}>Sign out</button>
        <Link href="/" className="link">Home</Link>
      </div>
    </section>
  );
}
