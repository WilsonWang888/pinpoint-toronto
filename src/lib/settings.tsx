"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Theme = "system" | "light" | "dark";

export interface Settings {
  theme: Theme;
  sound: boolean;
  /** Mouse-wheel / trackpad zoom speed multiplier (0.5–2). */
  zoomSpeed: number;
  /** Show the photo clue large at the top of each round. */
  bigPhotos: boolean;
  /** Send anonymous usage events (src/lib/analytics.ts). */
  analytics: boolean;
}

export const DEFAULT_SETTINGS: Settings = { theme: "system", sound: true, zoomSpeed: 1, bigPhotos: false, analytics: true };

export const SETTINGS_KEY = "pinpoint-toronto:settings";
const KEY = SETTINGS_KEY;

export function load(): Settings {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  /** Resolved theme after applying "system". */
  dark: boolean;
}

const SettingsContext = createContext<Ctx>({ settings: DEFAULT_SETTINGS, update: () => {}, dark: false });

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from localStorage
    setSettings(load());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const dark = settings.theme === "dark" || (settings.theme === "system" && systemDark);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return <SettingsContext value={{ settings, update, dark }}>{children}</SettingsContext>;
}

export const useSettings = () => useContext(SettingsContext);
