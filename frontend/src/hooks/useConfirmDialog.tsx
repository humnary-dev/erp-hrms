"use client";

import React, { createContext, useContext, useState, useRef, ReactNode } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface AlertOptions {
  title: string;
  message: string;
  confirmLabel?: string;
}

interface DialogState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant: "confirm" | "info";
  danger?: boolean;
}

interface ConfirmDialogContextType {
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  alertDialog: (opts: AlertOptions) => Promise<void>;
}

const ConfirmDialogContext = createContext<ConfirmDialogContextType | undefined>(undefined);

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const [dialogState, setDialogState] = useState<DialogState>({
    open: false,
    title: "",
    message: "",
    variant: "confirm",
  });

  const closeDialog = (result: boolean) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialogState((prev) => ({ ...prev, open: false }));
  };

  const confirm = (opts: ConfirmOptions): Promise<boolean> => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setDialogState({
        open: true,
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel || "Confirm",
        cancelLabel: opts.cancelLabel || "Cancel",
        variant: "confirm",
        danger: opts.danger,
      });
    });
  };

  const alertDialog = (opts: AlertOptions): Promise<void> => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    return new Promise<void>((resolve) => {
      resolverRef.current = () => resolve();
      setDialogState({
        open: true,
        title: opts.title,
        message: opts.message,
        confirmLabel: opts.confirmLabel || "OK",
        variant: "info",
        danger: false,
      });
    });
  };

  return (
    <ConfirmDialogContext.Provider value={{ confirm, alertDialog }}>
      {children}
      <ConfirmDialog
        open={dialogState.open}
        title={dialogState.title}
        message={dialogState.message}
        confirmLabel={dialogState.confirmLabel}
        cancelLabel={dialogState.cancelLabel}
        variant={dialogState.variant}
        danger={dialogState.danger}
        onConfirm={() => closeDialog(true)}
        onCancel={() => closeDialog(false)}
      />
    </ConfirmDialogContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmDialogContext);
  if (!context) {
    throw new Error("useConfirm must be used within a ConfirmDialogProvider");
  }
  return context.confirm;
}

export function useAlertDialog() {
  const context = useContext(ConfirmDialogContext);
  if (!context) {
    throw new Error("useAlertDialog must be used within a ConfirmDialogProvider");
  }
  return context.alertDialog;
}
