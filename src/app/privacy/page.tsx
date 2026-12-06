import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Privacy · Pinpoint Toronto" };

export default function Privacy() {
  return (
    <main className="home">
      <article className="panel panel--wide prose">
        <h1 className="page-title">Privacy</h1>
        <p className="muted">Last updated December 2026.</p>
        <h2>Without an account</h2>
        <p>
          Your scores, streak, badges and settings are saved only in your browser (local storage). Nothing about
          your games is sent to us. Clearing your browser data erases them.
        </p>
        <h2>With an account</h2>
        <p>
          If you create an account, we store your email address (to sign you in and send sign-in, confirmation and
          password-reset emails), your password (only as a secure hash, never readable by us), a username and display
          name you choose, your friend code, your featured badge, and your daily scores and guesses (so your streak
          and history are saved across devices). If you sign in with Google, we receive your email address and name
          from Google. Only you and people you&apos;ve added as friends can see your name and scores; your username
          is public so friends can find you, but your email address is never shown to anyone. Accounts are hosted by
          Supabase.
        </p>
        <h2>Problem reports</h2>
        <p>If you send a report, we store your message, the page and place it was about, and the time.</p>
        <h2>Third parties</h2>
        <p>
          The map loads tiles from OpenFreeMap and photos from Wikimedia Commons, so those services see your IP
          address like any website you visit. We don&apos;t use ads or tracking cookies.
        </p>
        <h2>Deleting your data</h2>
        <p>
          {CONTACT_EMAIL ? (
            <>
              Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we&apos;ll delete your account
              and scores.
            </>
          ) : (
            "Contact us and we'll delete your account and scores."
          )}
        </p>
        <Link href="/" className="link">Home</Link>
      </article>
    </main>
  );
}
