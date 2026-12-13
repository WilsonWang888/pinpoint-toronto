"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { browserLabel, captureReferral, track } from "@/lib/analytics";
import { installErrorHandlers } from "@/lib/errors";

/** Page views and global error handlers. Mounted once in the root layout. */
export default function Telemetry() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    installErrorHandlers();
  }, []);

  useEffect(() => {
    const props: Record<string, string | boolean | null> = {};
    if (first.current) {
      first.current = false;
      captureReferral();
      // Where visitors come from (domain only) and whether they use the installed app.
      try {
        props.ref = document.referrer ? new URL(document.referrer).hostname : null;
      } catch {
        props.ref = null;
      }
      props.standalone = window.matchMedia("(display-mode: standalone)").matches;
      // Which address and kind of browser (e.g. "Safari · iPhone"), to explain visitor counts.
      props.host = window.location.hostname;
      props.browser = browserLabel();
    }
    track("page_view", props);
  }, [pathname]);

  return null;
}
