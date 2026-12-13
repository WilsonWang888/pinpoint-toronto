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
          Your scores, streak, badges and settings are saved only in your browser (local storage). Clearing your
          browser data erases them. The only things sent to us are the anonymous usage stats and error reports
          described below.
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
        <h2>Anonymous usage stats</h2>
        <p>
          To see which features get used, the game records events such as &ldquo;opened a page&rdquo;,
          &ldquo;finished a puzzle (score)&rdquo;, &ldquo;shared a result&rdquo; or &ldquo;signed up&rdquo;, with the time,
          the page, the site you came from (domain only), the kind of browser and device (such as &ldquo;Safari ·
          iPhone&rdquo;) and a random id stored in your browser. If you&apos;re signed in, events are linked to your
          account, including ones from before you signed in on that browser. To avoid counting one person several
          times (for example in private tabs), events also carry a code that changes every day, made on our server
          from your network address and browser type mixed with a secret; it can&apos;t be turned back into your
          address. We don&apos;t record IP addresses, names or emails with them, and we never sell or share them.
          Turn this off any time in <Link href="/settings">Settings → Your data</Link>.
        </p>
        <h2>Error reports</h2>
        <p>
          If the game crashes, it sends us the error message, the page and your browser version so we can fix it.
        </p>
        <h2>Third parties</h2>
        <p>
          The map loads tiles from OpenFreeMap and photos from Wikimedia Commons, so those services see your IP
          address like any website you visit. We don&apos;t use ads or tracking cookies.
        </p>
        <h2>Getting or deleting your data</h2>
        <p>
          In <Link href="/settings">Settings → Your data</Link> you can download everything we hold about you (and
          everything saved in your browser) as a file, and permanently delete your account. Deleting removes your
          sign-in, username, friends and saved scores straight away; problem reports and usage events are kept
          without any link to you.
          {CONTACT_EMAIL && (
            <>
              {" "}
              Questions? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            </>
          )}
        </p>
      </article>
    </main>
  );
}
