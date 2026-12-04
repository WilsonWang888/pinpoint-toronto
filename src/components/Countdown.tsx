"use client";

import { useEffect, useState } from "react";
import { msUntilNextPuzzle } from "@/lib/daily";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Countdown() {
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setMs(msUntilNextPuzzle(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  if (ms === null) return <span className="countdown">--:--:--</span>;
  const s = Math.floor(ms / 1000);
  return (
    <span className="countdown">
      {pad(Math.floor(s / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}
    </span>
  );
}
