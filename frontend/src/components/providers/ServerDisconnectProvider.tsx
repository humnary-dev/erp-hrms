"use client";

import React, { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useConnectionStore } from "@/store/useConnectionStore";
import { checkServerHealth } from "@/lib/api/health";
import ServerDisconnectModal from "@/components/ui/ServerDisconnectModal";

const CONNECTED_INTERVAL_MS = 8000; // 8 seconds during normal operation
const DISCONNECTED_INTERVAL_MS = 3000; // 3 seconds when disconnected for fast recovery

export function ServerDisconnectProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const isDisconnected = useConnectionStore((s) => s.isDisconnected);
  const prevDisconnectedRef = useRef(isDisconnected);

  // Auto-refetch active queries upon recovery
  useEffect(() => {
    if (prevDisconnectedRef.current && !isDisconnected) {
      // Reconnected! Invalidate queries to refresh view data
      queryClient.invalidateQueries();
    }
    prevDisconnectedRef.current = isDisconnected;
  }, [isDisconnected, queryClient]);

  // Periodic heartbeat polling loop
  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;

    const runHeartbeat = async () => {
      if (!isMounted) return;
      await checkServerHealth();
      if (!isMounted) return;
      const interval = useConnectionStore.getState().isDisconnected
        ? DISCONNECTED_INTERVAL_MS
        : CONNECTED_INTERVAL_MS;
      timerId = setTimeout(runHeartbeat, interval);
    };

    // Initial delayed start (wait 2s after load to not compete with initial page queries)
    timerId = setTimeout(runHeartbeat, 2000);

    // Visibility change handler: check immediately when user switches back to tab
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkServerHealth();
      }
    };

    // Window network state events
    const handleOffline = () => {
      useConnectionStore.getState().setDisconnected(true, "Browser network is offline");
    };

    const handleOnline = () => {
      checkServerHealth();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return (
    <>
      {children}
      <ServerDisconnectModal />
    </>
  );
}
