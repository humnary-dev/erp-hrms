"use client";

import React from "react";

interface ProgressBarProps {
  /** Show the bar and run its sweep animation. Renders nothing when false. */
  active: boolean;
  /** Tailwind classes for the moving bar's color, e.g. "bg-teal-500". Defaults to the app's
   *  generic accent so this drops into any form/button without a color prop. */
  barClassName?: string;
  /** Tailwind classes for the track (background) — height, rounding, margin, etc. */
  className?: string;
}

// Indeterminate progress bar for in-flight save/upload actions. There's no real completion
// percentage for a plain form save (todos/MOD-01/Upload_Save_Progress_Bar_Animation_frontend.md) —
// and the current fetch-based API client has no upload-progress event either — so this animates a
// bounded left-to-right sweep rather than claiming a percentage it doesn't have. Swap in a
// determinate bar later for the handful of flows where a real XHR-tracked percentage is worth it.
export default function ProgressBar({ active, barClassName = "bg-blue-500", className = "" }: ProgressBarProps) {
  if (!active) return null;

  return (
    <div
      role="progressbar"
      aria-label="Working…"
      className={`relative h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 ${className}`}
    >
      <div
        className={`absolute inset-y-0 w-1/3 rounded-full ${barClassName}`}
        style={{ animation: "progress-sweep 1.1s ease-in-out infinite" }}
      />
    </div>
  );
}
