"use client";

import { DEV_TOOLS, rerollDev, setDevEnabled, useDev } from "@/lib/dev";
import { useToday } from "@/lib/useToday";

/** Temporary developer switch, shown in the header in `npm run dev`. */
export default function DevToggle() {
  const dev = useDev();
  const today = useToday();
  if (!DEV_TOOLS || !today) return null;

  return (
    <div className={`dev-toggle ${dev.enabled ? "dev-toggle--on" : ""}`}>
      <label title="Random places for today, results reset (dev only)">
        <input
          type="checkbox"
          checked={dev.enabled}
          onChange={(e) => setDevEnabled(e.target.checked, today)}
        />
        Dev
      </label>
      {dev.enabled && (
        <button onClick={() => rerollDev(today)} title="New random places, reset results" aria-label="New random places">
          🎲
        </button>
      )}
    </div>
  );
}
