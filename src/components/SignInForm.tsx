"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import {
  backendMode,
  completeDemoReset,
  completeDemoSignIn,
  googleSignInEnabled,
  sendMagicLink,
  sendPasswordReset,
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
  usernameAvailable,
} from "@/lib/backend";
import { MIN_PASSWORD, normalizeUsername, usernameProblem } from "@/lib/backend/validate";
import { track } from "@/lib/analytics";

export type SignInMode = "signin" | "signup" | "forgot" | "link";
type Sent = null | "link" | "reset" | "confirm";

/**
 * Email + password accounts, with a magic link ("email me a link instead"),
 * password reset and, when enabled, Google. In demo mode the "emails" are
 * buttons on screen.
 */
export default function SignInForm({ initialMode = "signin" }: { initialMode?: SignInMode }) {
  const router = useRouter();
  const id = useId();
  const [mode, setMode] = useState<SignInMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent>(null);
  const [available, setAvailable] = useState<{ name: string; ok: boolean } | null>(null);

  const uname = normalizeUsername(username);
  const unameProblem = uname ? usernameProblem(uname) : null;

  // Check the username as it's typed (debounced).
  useEffect(() => {
    if (mode !== "signup" || !uname || unameProblem) return;
    const t = setTimeout(() => usernameAvailable(uname).then((ok) => setAvailable({ name: uname, ok })), 350);
    return () => clearTimeout(t);
  }, [mode, uname, unameProblem]);

  function go(next: SignInMode) {
    setMode(next);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    let err: string | null = null;
    if (mode === "signin") {
      err = await signInWithPassword(email, password);
      if (!err) track("sign_in", { method: "password" });
    } else if (mode === "signup") {
      const r = await signUpWithPassword(email, password, uname);
      err = r.error;
      if (!err) track("sign_up", { method: "password", needs_confirm: r.needsConfirm });
      if (!err && r.needsConfirm) setSent("confirm");
    } else if (mode === "forgot") {
      err = await sendPasswordReset(email);
      if (!err) {
        setSent("reset");
        track("password_reset_sent");
      }
    } else {
      err = await sendMagicLink(email);
      if (!err) {
        setSent("link");
        track("magic_link_sent");
      }
    }
    setError(err);
    setBusy(false);
  }

  async function google() {
    track("sign_in", { method: "google" });
    setError(await signInWithGoogle());
  }

  if (sent) {
    const demo = backendMode === "demo";
    const what = sent === "link" ? "a sign-in link" : sent === "reset" ? "a link to reset your password" : "a link to confirm your account";
    return (
      <div className="signin-sent">
        <p>
          📬 {demo ? <><b>Demo mode:</b> on the real site we&apos;d email {what} to <b>{email}</b>.</> : <>Check <b>{email}</b> for {what}.</>}
          {!demo && sent === "confirm" && " Once you've confirmed, you're signed in."}
          {!demo && sent === "link" && " You can close this tab; the link signs you in."}
        </p>
        {demo && sent === "link" && (
          <button className="btn" onClick={() => completeDemoSignIn()}>Open the sign-in link</button>
        )}
        {demo && sent === "reset" && (
          <button className="btn" onClick={() => completeDemoReset().then(() => router.push("/reset-password"))}>
            Open the reset link
          </button>
        )}
        <button className="btn btn--ghost btn--small" onClick={() => { setSent(null); go("signin"); }}>Back to sign in</button>
      </div>
    );
  }

  const title = { signin: "Sign in", signup: "Create an account", forgot: "Reset your password", link: "Get a sign-in link" }[mode];
  const button = busy
    ? "One moment…"
    : { signin: "Sign in", signup: "Create account", forgot: "Email me a reset link", link: "Email me a sign-in link" }[mode];
  const signupBlocked = mode === "signup" && (!!unameProblem || (available?.name === uname && !available.ok));

  return (
    <div className="signin">
      <h2 className="section-title">{title}</h2>

      {googleSignInEnabled && (mode === "signin" || mode === "signup") && (
        <>
          <button type="button" className="btn btn--ghost btn--google" onClick={google}>
            <span aria-hidden>G</span> Continue with Google
          </button>
          <p className="signin-or"><span>or</span></p>
        </>
      )}

      <form onSubmit={submit} className="stack">
        {mode === "signup" && (
          <div className="field">
            <label htmlFor={`${id}-user`}>Username</label>
            <span className="field-at">
              <span aria-hidden>@</span>
              <input
                id={`${id}-user`}
                aria-describedby={`${id}-user-hint`}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="yourname"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={21}
              />
            </span>
            <small id={`${id}-user-hint`} aria-live="polite" className={unameProblem || (available?.name === uname && !available.ok) ? "error" : "muted"}>
              {!uname
                ? "What friends see on leaderboards, and can use to add you."
                : unameProblem ??
                  (available?.name === uname ? (available.ok ? `✓ @${uname} is available` : `@${uname} is taken`) : "Checking…")}
            </small>
          </div>
        )}

        <div className="field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            id={`${id}-email`}
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>

        {(mode === "signin" || mode === "signup") && (
          <div className="field">
            <span className="field-row">
              <label htmlFor={`${id}-pw`}>Password</label>
              {mode === "signin" && (
                <button type="button" className="btn btn--quiet btn--small" onClick={() => go("forgot")}>Forgot password?</button>
              )}
            </span>
            <span className="field-at">
              <input
                id={`${id}-pw`}
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "signup" ? MIN_PASSWORD : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
              <button
                type="button"
                className="field-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </span>
            {mode === "signup" && <small className="muted">At least {MIN_PASSWORD} characters.</small>}
          </div>
        )}

        <button className="btn" disabled={busy || signupBlocked}>{button}</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>

      <div className="signin-links">
        {mode === "signin" && (
          <>
            <p>New here?</p>
            <button className="btn btn--ghost" onClick={() => go("signup")}>Create an account</button>
            <button className="btn btn--quiet" onClick={() => go("link")}>Email me a sign-in link instead</button>
          </>
        )}
        {mode === "signup" && (
          <>
            <p>Already have an account?</p>
            <button className="btn btn--ghost" onClick={() => go("signin")}>Sign in instead</button>
          </>
        )}
        {(mode === "forgot" || mode === "link") && (
          <button className="btn btn--quiet" onClick={() => go("signin")}>Back to sign in with a password</button>
        )}
      </div>
    </div>
  );
}
