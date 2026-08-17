"use client";

import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/queryClient";
import { ConfirmDialogProvider } from "@/hooks/useConfirmDialog";
import { DependencyBlockedProvider } from "@/hooks/useDependencyBlockedDialog";

export default function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <ConfirmDialogProvider>
        <DependencyBlockedProvider>{children}</DependencyBlockedProvider>
      </ConfirmDialogProvider>
    </QueryClientProvider>
  );
}
