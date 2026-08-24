"use client";

import React, { useEffect, useState } from "react";
import { WifiOff, RefreshCw, AlertTriangle, ShieldCheck } from "lucide-react";
import { useConnectionStore } from "@/store/useConnectionStore";
import { checkServerHealth } from "@/lib/api/health";
import { useScrollLock } from "@/hooks/useScrollLock";

export default function ServerDisconnectModal() {
  const isDisconnected = useConnectionStore((s) => s.isDisconnected);
  const isChecking = useConnectionStore((s) => s.isChecking);
  const consecutiveFailures = useConnectionStore((s) => s.consecutiveFailures);
  const lastHeartbeatError = useConnectionStore((s) => s.lastHeartbeatError);

  const [elapsedSec, setElapsedSec] = useState(0);

  // Lock scroll while modal is visible
  useScrollLock(isDisconnected);

  // Track elapsed seconds since disconnection
  useEffect(() => {
    if (!isDisconnected) return;
    const startTime = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isDisconnected]);

  if (!isDisconnected) return null;

  const handleManualRetry = async () => {
    if (isChecking) return;
    await checkServerHealth();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="disconnect-modal-title"
      aria-describedby="disconnect-modal-desc"
      className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 select-none animate-in fade-in duration-200"
    >
      <div className="bg-white dark:bg-slate-900 border border-amber-500/30 dark:border-amber-500/20 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Top Banner with pulsing indicator */}
        <div className="p-5 bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-amber-500/15 border-b border-amber-500/20">
          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center">
              <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75 animate-ping" />
              <div className="relative p-2.5 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-inner">
                <WifiOff className="w-6 h-6 animate-pulse" />
              </div>
            </div>
            <div>
              <h2
                id="disconnect-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight"
              >
                Server Connection Lost
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Attempting to reconnect...
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs">
          <p id="disconnect-modal-desc" className="text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            The frontend has lost communication with the backend service. All requests are temporarily paused while we monitor for recovery.
          </p>

          {/* Diagnostic status badge */}
          <div className="p-3 bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Reconnection attempts:</span>
              <span className="font-mono font-bold text-slate-700 dark:text-slate-200 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                {consecutiveFailures > 0 ? consecutiveFailures : 1}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Time disconnected:</span>
              <span className="font-mono text-slate-700 dark:text-slate-200 font-semibold">
                {elapsedSec}s
              </span>
            </div>
            {lastHeartbeatError && (
              <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-start gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                <span className="truncate">{lastHeartbeatError}</span>
              </div>
            )}
          </div>

          {/* User Assurance Banner */}
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-start gap-2.5 text-[11px] text-blue-700 dark:text-blue-300">
            <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <span className="leading-snug">
              Your active workspace is preserved. As soon as the server is reachable, this dialog will dismiss automatically.
            </span>
          </div>
        </div>

        {/* Footer with Manual Retry Action */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <RefreshCw className={`w-3 h-3 ${isChecking ? "animate-spin text-amber-500" : ""}`} />
            <span>{isChecking ? "Checking server..." : "Auto-retrying in background"}</span>
          </div>

          <button
            type="button"
            onClick={handleManualRetry}
            disabled={isChecking}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`} />
            {isChecking ? "Testing..." : "Retry Now"}
          </button>
        </div>
      </div>
    </div>
  );
}
