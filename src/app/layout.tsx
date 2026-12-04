import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pinpoint Toronto",
  description: "A daily Toronto geography game. Five places, one map: how well do you know the 6ix?",
  appleWebApp: { capable: true, title: "Pinpoint TO", statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Pinpoint Toronto",
    description: "A daily Toronto geography game.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1f3a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA">
      <body>{children}</body>
    </html>
  );
}
