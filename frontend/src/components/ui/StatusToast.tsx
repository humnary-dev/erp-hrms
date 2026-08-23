"use client";

import React, { useEffect, useRef, useCallback } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

interface StatusToastProps {
  variant: "success" | "error";
  message: string | null | undefined;
  onDismiss: () => void;
  durationMs?: number;
  className?: string;
}

export default function StatusToast({
  variant,
  message,
  onDismiss,
  durationMs = 1000,
  className = "",
}: StatusToastProps) {
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const toastRef = useRef<HTMLDivElement | null>(null);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (durationMs > 0 && message) {
      timerRef.current = setTimeout(() => {
        onDismiss();
      }, durationMs);
    }
  }, [durationMs, message, onDismiss]);

  const pauseTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (!message) return;

    startTimer();

    const handleClickOutside = (e: MouseEvent) => {
      if (toastRef.current && !toastRef.current.contains(e.target as Node)) {
        onDismiss();
      }
    };

    const listenTimer = setTimeout(() => {
      document.addEventListener("click", handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(listenTimer);
      document.removeEventListener("click", handleClickOutside);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [message, startTimer, onDismiss]);

  if (!message) return null;

  const isSuccess = variant === "success";

  return (
    <div
      ref={toastRef}
      onMouseEnter={pauseTimer}
      onMouseLeave={startTimer}
      className={`absolute left-4 right-4 top-full mt-2 z-30 pointer-events-auto flex items-center justify-between gap-2 p-2.5 rounded-lg text-xs shadow-lg transition-all duration-200 ${
        isSuccess
          ? "bg-emerald-50 dark:bg-emerald-950/95 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
          : "bg-rose-50 dark:bg-rose-950/95 border border-rose-500/30 text-rose-800 dark:text-rose-200"
      } ${className}`}
    >
      <div className="flex items-center gap-2 overflow-hidden">
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
        )}
        <span className="truncate font-medium">{message}</span>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        className="p-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10 shrink-0 transition-colors"
        aria-label="Dismiss toast"
      >
        <X className="w-3.5 h-3.5 opacity-70 hover:opacity-100" />
      </button>
    </div>
  );
}
