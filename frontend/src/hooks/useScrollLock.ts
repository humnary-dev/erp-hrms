"use client";

import { useEffect } from "react";

// Global reference counter to handle nested or stacked modals cleanly
let lockCount = 0;
let originalOverflow = "";

export function lockScroll() {
  if (typeof document === "undefined") return;
  if (lockCount === 0) {
    originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  lockCount++;
}

export function unlockScroll() {
  if (typeof document === "undefined") return;
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = originalOverflow || "";
  }
}

/**
 * React hook that locks background scrolling when `isLocked` is true.
 * Automatically restores scroll on unmount or when `isLocked` becomes false.
 */
export function useScrollLock(isLocked: boolean = true) {
  useEffect(() => {
    if (!isLocked) return;
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [isLocked]);
}
