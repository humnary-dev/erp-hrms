"use client";

import React, { useState, useLayoutEffect } from "react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { Palette, Check, Sun, Moon } from "lucide-react";

export default function ThemeSelector() {
  const { theme, setTheme, mode, toggleMode } = useWorkforceStore();
  const [isOpen, setIsOpen] = useState(false);

  // useLayoutEffect (not useEffect) so this re-applies before paint on every render — including
  // the dev-only React Strict Mode remount, which clears the class the layout's inline
  // pre-hydration script set since that class isn't JSX-managed. See
  // node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md
  // ("Re-applying attributes in development").
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (mode === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
    }
  }, [mode]);

  // displayMode/activeConfig (not the raw `mode`/`theme` above) drive anything rendered before
  // mount, so the first client render matches the server — see useThemeConfig's doc comment.
  const { mode: displayMode, themeConfig: activeConfig } = useThemeConfig();

  return (
    <div className="flex items-center gap-2">
      {/* Light / Dark Mode Toggle Button */}
      <button
        onClick={toggleMode}
        className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
        title={`Switch to ${displayMode === "dark" ? "Light" : "Dark"} Mode`}
      >
        {displayMode === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-500" />}
      </button>

      {/* Accent Color Palette Selector */}
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 transition-colors"
          title="Select Accent Theme Color"
        >
          <Palette className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className={`w-2 h-2 rounded-full ${activeConfig.dotColor}`} />
          <span className="hidden sm:inline font-medium">{activeConfig.name}</span>
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
            <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl py-1 z-40 text-xs animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-1.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
                <span>Accent Color</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">{mode.toUpperCase()}</span>
              </div>
              {Object.values(THEME_CONFIGS).map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTheme(t.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors ${
                    theme === t.id ? "text-slate-900 dark:text-slate-100 font-semibold bg-slate-50 dark:bg-slate-800/40" : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${t.dotColor}`} />
                    <span>{t.name}</span>
                  </div>
                  {theme === t.id && <Check className={`w-3.5 h-3.5 ${activeConfig.textAccent}`} />}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
