"use client";

import React, { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/queryClient";
import { ConfirmDialogProvider } from "@/hooks/useConfirmDialog";
import { DependencyBlockedProvider } from "@/hooks/useDependencyBlockedDialog";
import { ServerDisconnectProvider } from "@/components/providers/ServerDisconnectProvider";
import { useWorkforceStore } from "@/store/useWorkforceStore";

function ThemeSync() {
  const mode = useWorkforceStore((s) => s.mode);

  useEffect(() => {
    const root = document.documentElement;
    if (mode === "light") {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.add("dark");
      root.classList.remove("light");
    }
  }, [mode]);

  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <ServerDisconnectProvider>
        <ConfirmDialogProvider>
          <DependencyBlockedProvider>
            <ThemeSync />
            {children}
          </DependencyBlockedProvider>
        </ConfirmDialogProvider>
      </ServerDisconnectProvider>
    </QueryClientProvider>
  );
}
