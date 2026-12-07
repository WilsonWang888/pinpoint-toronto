import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { SettingsProvider } from "@/lib/settings";
import AccountSync from "@/components/AccountSync";
import SiteHeader from "@/components/SiteHeader";
import ServiceWorker from "@/components/ServiceWorker";
import Telemetry from "@/components/Telemetry";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: "A daily Toronto geography game. Five places, one map: how well do you know the 6ix?",
  appleWebApp: { capable: true, title: "Pinpoint TO", statusBarStyle: "black-translucent" },
  openGraph: {
    title: SITE_NAME,
    description: "A daily Toronto geography game. Five places, one map.",
    type: "website",
    siteName: SITE_NAME,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#c8102e" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1116" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA">
      <body>
        <SettingsProvider>
          <SiteHeader />
          {children}
          <AccountSync />
          {/* usePathname needs a Suspense boundary on dynamic routes (/r/[code]). */}
          <Suspense fallback={null}>
            <Telemetry />
          </Suspense>
        </SettingsProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
