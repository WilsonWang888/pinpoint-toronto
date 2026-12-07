"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import AccountMenu from "./AccountMenu";
import DevToggle from "./DevToggle";

const NAV = [
  { href: "/archive", label: "Archive" },
  { href: "/practice", label: "Practice" },
  { href: "/explore", label: "Explore" },
];

/** Site-wide top bar: logo (home) on the left, main pages, then the account menu on the right. */
export default function SiteHeader() {
  return (
    // usePathname (for the active link) needs a Suspense boundary on dynamic routes.
    <Suspense fallback={<HeaderBar pathname={null} />}>
      <HeaderWithPath />
    </Suspense>
  );
}

function HeaderWithPath() {
  return <HeaderBar pathname={usePathname()} />;
}

function HeaderBar({ pathname }: { pathname: string | null }) {
  return (
    <header className="site-header">
      <Link href="/" className="site-logo" aria-label="Pinpoint Toronto, home">
        Pinpoint <span>Toronto</span>
      </Link>
      <nav className="site-nav" aria-label="Main">
        {NAV.map((n) => {
          const active = pathname === n.href || pathname?.startsWith(`${n.href}/`);
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}>
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="site-header-end">
        <DevToggle />
        <AccountMenu pathname={pathname} />
      </div>
    </header>
  );
}
