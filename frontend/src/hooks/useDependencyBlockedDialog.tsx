"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";
import DependencyBlockedModal, { DependencyDetail } from "@/components/ui/DependencyBlockedModal";

export interface DependencyBlockedOptions {
  title?: string;
  message: string;
  details?: DependencyDetail[];
}

interface DependencyBlockedContextType {
  showDependencyBlocked: (options: DependencyBlockedOptions) => void;
}

const DependencyBlockedContext = createContext<DependencyBlockedContextType | undefined>(undefined);

export const DependencyBlockedProvider = ({ children }: { children: ReactNode }) => {
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    options: DependencyBlockedOptions;
  }>({
    isOpen: false,
    options: { message: "" },
  });

  const showDependencyBlocked = (options: DependencyBlockedOptions) => {
    setModalState({ isOpen: true, options });
  };

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  };

  return (
    <DependencyBlockedContext.Provider value={{ showDependencyBlocked }}>
      {children}
      <DependencyBlockedModal
        isOpen={modalState.isOpen}
        onClose={handleClose}
        title={modalState.options.title}
        message={modalState.options.message}
        details={modalState.options.details}
      />
    </DependencyBlockedContext.Provider>
  );
};

export const useDependencyBlockedDialog = () => {
  const context = useContext(DependencyBlockedContext);
  if (!context) {
    throw new Error("useDependencyBlockedDialog must be used within a DependencyBlockedProvider");
  }
  return context;
};
