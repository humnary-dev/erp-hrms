"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  size?: "standard" | "fit" | "compact" | "large" | "fullscreen";
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  hideHeader?: boolean;
  closeOnBackdrop?: boolean;
  id?: string;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  size = "standard",
  headerRight,
  footer,
  children,
  className = "",
  bodyClassName = "",
  hideHeader = false,
  closeOnBackdrop = false,
  id,
}: ModalProps) {
  const { themeConfig } = useThemeConfig();

  // Lock background scroll when open
  useScrollLock(isOpen);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getSizeClasses = () => {
    switch (size) {
      case "compact":
        return "w-full max-w-md max-h-[85vh]";
      case "large":
        return "w-[96vw] lg:w-[85vw] h-[92vh] lg:h-[88vh]";
      case "fullscreen":
        return "w-full h-full max-w-none max-h-none rounded-none";
      case "fit":
        // Add/edit forms: width and height fit the content, growing up to a cap — never a fixed
        // box like "standard". The height cap plus the body's own flex-1 overflow-y-auto (below)
        // is what keeps a long form scrolling internally instead of overflowing the viewport.
        return "w-[92vw] sm:w-auto sm:max-w-2xl max-h-[90vh]";
      case "standard":
      default:
        // Fixed 65% width × 80% height of viewport — for modals whose content is a table/list,
        // where a stable box size (not one that jumps around with row count) is the point.
        return "w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh]";
    }
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (closeOnBackdrop && e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      id={id}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        className={`bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 ${getSizeClasses()} ${className}`}
      >
        {/* Banded Header */}
        {!hideHeader && (
          <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div
                  className={`w-8 h-8 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold shrink-0`}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-2">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
                title="Close (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content Body (internal scroll only) */}
        <div className={`flex-1 overflow-y-auto ${bodyClassName}`}>
          {children}
        </div>

        {/* Banded Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
