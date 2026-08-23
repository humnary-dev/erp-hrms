"use client";

import { useEffect, useState } from "react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS, ThemeColor } from "@/lib/theme";

// The server always renders the "blue"/"dark" defaults (it has no access to localStorage), while
// the store's `theme`/`mode` are read synchronously from localStorage on the client and can
// already differ on first render for a returning user. Any component that turns those into
// different className strings (or elements) before mount would hydrate mismatched, which makes
// React discard and remount that subtree on the client — including the layout's pre-paint theme
// script, which then logs a dev-only "Scripts inside React component" warning (see
// src/app/layout.tsx). Gate on `mounted` so the first client render matches the server, then
// flip to the real values right after mount. Must mirror DEFAULT_THEME_STATE in
// src/store/useWorkforceStore.ts.
export function useThemeConfig() {
  const theme = useWorkforceStore((s) => s.theme);
  const mode = useWorkforceStore((s) => s.mode);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const displayTheme: ThemeColor = mounted ? theme : "blue";
  const displayMode = mounted ? mode : "dark";

  return {
    theme: displayTheme,
    mode: displayMode,
    themeConfig: THEME_CONFIGS[displayTheme] || THEME_CONFIGS.blue,
    mounted,
  };
}
