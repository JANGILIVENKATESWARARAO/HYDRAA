import { useState, useEffect } from "react";
import type { ThemeMode } from "./types";

// ─── Theme hook ───────────────────────────────────────────────────────────────

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>("dark");

  useEffect(() => {
    const el = document.documentElement;
    mode === "dark" ? el.classList.add("dark") : el.classList.remove("dark");
  }, [mode]);

  return { mode, setMode, isDark: mode === "dark" };
}
