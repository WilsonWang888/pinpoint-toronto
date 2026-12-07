"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  addFriend,
  backendConfigured,
  backendMode,
  getProfile,
  leaderboard,
  type LeaderboardRow,
  type Profile,
  removeFriend,
  signOut,
  updateProfile,
  useSession,
} from "@/lib/backend";
import { DEMO_FRIENDS, resetDemo } from "@/lib/backend/demo";
import { normalizeUsername } from "@/lib/backend/validate";
import { badgeById } from "@/lib/badges";
import { MAX_DAILY_SCORE, SITE_URL } from "@/lib/config";
import { puzzleNumberFor } from "@/lib/daily";
import { useToday } from "@/lib/useToday";
import { HISTORY_SYNCED } from "./AccountSync";
import SignInForm from "./SignInForm";
import { newShareId, track } from "@/lib/analytics";

type Tab = "today" | "week" | "streak";

/** Uses useSearchParams (?add=CODE invite links): render inside <Suspense>. */
export default function Friends() {
  const session = useSession();
  const today = useToday();
  const invite = useSearchParams().get("add")?.trim() || null;

  if (!backendConfigured) {
    return (
      <section className="panel">
        <h1 className="page-title">Friends</h1>
        <p className="muted">Accounts are turned off on this copy of the game.</p>
        <Link href="/" className="link">Home</Link>
      </section>
    );
  }
  if (session === undefined || !today) return <section className="panel"><p className="muted">Loading…</p></section>;

  return (
    <section className="panel panel--wide">
      <h1 className="page-title">Friends</h1>
      {backendMode === "demo" && (
        <p className="demo-banner">
          Demo mode: accounts, friends and their scores are simulated in this browser until the real account server is
          set up.
        </p>
      )}
      {session ? (
        <Board today={today} invite={invite} />
      ) : (
        <>
          <p>
            Sign in to <b>save your streak</b> across devices, <b>add friends</b> and see <b>friend leaderboards</b>.
          </p>
          {invite && <p className="badge-pill">You&apos;ve been invited! Create an account or sign in to add {invite}.</p>}
          <SignInForm initialMode={invite ? "signup" : "signin"} />
        </>
      )}
      <Link href="/" className="link">Home</Link>
    </section>
  );
}

function Board({ today, invite }: { today: string; invite: string | null }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [tab, setTab] = useState<Tab>("today");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    const [p, r] = await Promise.all([getProfile(), leaderboard(today)]);
    setProfile(p);
    setName((n) => n || p?.display_name || "");
    setHandle((h) => h || p?.username || "");
    setRows(r);
  }, [today]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from the account server
    void refresh();
    window.addEventListener(HISTORY_SYNCED, refresh);
    return () => window.removeEventListener(HISTORY_SYNCED, refresh);
  }, [refresh]);

  // ?add=CODE invite link
  useEffect(() => {
    if (!invite) return;
    addFriend(invite).then((err) => {
      if (!err) track("friend_add", { by: "invite" });
      setMsg(err ?? `Added friend ${invite}!`);
      void refresh();
      window.history.replaceState(null, "", "/friends");
    });
  }, [invite, refresh]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const err = await addFriend(code);
    setMsg(err ?? "Friend added!");
    if (!err) track("friend_add", { by: code.trim().startsWith("@") ? "username" : "code" });
    if (!err) {
      setCode("");
      void refresh();
    }
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const err = await updateProfile({ display_name: name.trim().slice(0, 30) });
    setMsg(err ?? "Name saved.");
    void refresh();
  }

  async function saveHandle(e: React.FormEvent) {
    e.preventDefault();
    const err = await updateProfile({ username: handle });
    setMsg(err ?? "Username saved.");
    if (!err) setHandle(normalizeUsername(handle));
    void refresh();
  }

  async function copyInvite() {
    if (!profile) return;
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
    const shareId = newShareId();
    await navigator.clipboard.writeText(
      `Play Pinpoint Toronto with me! Add me as a friend: ${origin}/friends?add=${profile.friend_code}&via=${shareId}`,
    );
    track("invite_copy", { share_id: shareId });
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const sorted = [...(rows ?? [])].sort((a, b) => {
    const v = (r: LeaderboardRow) => (tab === "today" ? r.today ?? -1 : tab === "week" ? r.week : r.streak);
    return v(b) - v(a) || a.name.localeCompare(b.name);
  });
  const value = (r: LeaderboardRow) =>
    tab === "today"
      ? r.today !== null ? `${r.today}/${MAX_DAILY_SCORE}` : "not yet"
      : tab === "week"
        ? `${r.week} · ${r.weekPlayed}/7 days`
        : `🔥 ${r.streak}`;
  const ranked = (r: LeaderboardRow) => (tab === "today" ? r.today !== null : tab === "week" ? r.weekPlayed > 0 : r.streak > 0);

  return (
    <>
      <div className="chips" role="tablist" aria-label="Leaderboard">
        {(
          [
            ["today", `Today · #${puzzleNumberFor(today)}`],
            ["week", "This week"],
            ["streak", "Streaks"],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`chip ${tab === t ? "chip--on" : ""}`} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>

      {rows === null ? (
        <p className="muted">Loading leaderboard…</p>
      ) : (
        <ol className="leaderboard">
          {sorted.map((r, i) => {
            const b = r.badge ? badgeById(r.badge) : null;
            return (
              <li key={r.userId} className={r.isMe ? "me" : ""}>
                <span className="rank">{ranked(r) ? i + 1 : "–"}</span>
                <span className="who">
                  {b && <span title={b.name}>{b.emoji} </span>}
                  {r.name}
                  {r.isMe && " (you)"}
                  {r.username && r.username !== r.name.toLowerCase() && <span className="handle">@{r.username}</span>}
                </span>
                <span className="pts">{value(r)}</span>
                {!r.isMe ? (
                  <button className="linkish" onClick={() => removeFriend(r.userId).then(refresh)} aria-label={`Remove ${r.name}`}>
                    remove
                  </button>
                ) : (
                  <span />
                )}
              </li>
            );
          })}
        </ol>
      )}
      {rows?.length === 1 && <p className="muted">No friends yet. Share your code below to get started.</p>}
      {rows && rows.find((r) => r.isMe)?.today === null && (
        <Link href="/play" className="btn">Play today&apos;s puzzle</Link>
      )}

      {profile && (
        <div className="card">
          <h2 className="section-title">Add friends</h2>
          <p>
            {profile.username && (
              <>
                Your username: <b>@{profile.username}</b> ·{" "}
              </>
            )}
            Friend code: <b className="code">{profile.friend_code}</b>{" "}
            <button className="btn btn--ghost btn--small" onClick={copyInvite}>
              {copied ? "Copied!" : "Copy invite link"}
            </button>
          </p>
          <form onSubmit={add} className="row">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="@username or friend code"
              maxLength={21}
              autoCapitalize="none"
              spellCheck={false}
              aria-label="Friend's username or code"
            />
            <button className="btn" disabled={code.trim().replace(/^@/, "").length < 3}>Add</button>
          </form>
          {backendMode === "demo" && (
            <p className="muted">
              Try adding the demo friend <b>@{DEMO_FRIENDS.find((f) => !f.autoAdd)?.username}</b> (or code{" "}
              <b>{DEMO_FRIENDS.find((f) => !f.autoAdd)?.friend_code}</b>).
            </p>
          )}
          {msg && <p className="muted" role="status">{msg}</p>}

          <h2 className="section-title">Your name</h2>
          <form onSubmit={saveName} className="row">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} aria-label="Display name" />
            <button className="btn btn--ghost">Save</button>
          </form>

          {profile.username !== null && (
            <>
              <h2 className="section-title">Username</h2>
              <form onSubmit={saveHandle} className="row">
                <span className="field-at" style={{ flex: 1 }}>
                  <span aria-hidden>@</span>
                  <input
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    maxLength={21}
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-label="Username"
                  />
                </span>
                <button className="btn btn--ghost" disabled={normalizeUsername(handle) === profile.username}>Save</button>
              </form>
              <p className="muted">Letters, numbers and underscores. Friends can add you with it.</p>
            </>
          )}
        </div>
      )}
      <div className="row-center">
        <button className="linkish" onClick={() => signOut()}>Sign out</button>
        {backendMode === "demo" && (
          <button className="linkish" onClick={() => { resetDemo(); window.location.reload(); }}>
            Reset demo accounts
          </button>
        )}
      </div>
    </>
  );
}
