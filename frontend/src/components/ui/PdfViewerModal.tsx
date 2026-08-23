"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  FileText,
  X,
  Download,
  ExternalLink,
  Printer,
  Maximize2,
  Minimize2,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";

interface PdfViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string | null;
  title?: string;
  subtitle?: string;
  filename?: string;
  isLoading?: boolean;
  isMerged?: boolean;
  errorMessage?: string | null;
}

export default function PdfViewerModal({
  isOpen,
  onClose,
  url,
  title = "Document Preview",
  subtitle,
  filename = "document.pdf",
  isLoading = false,
  isMerged,
  errorMessage,
}: PdfViewerModalProps) {
  const { themeConfig } = useThemeConfig();
  const [isMaximized, setIsMaximized] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useScrollLock(isOpen);

  // Handle escape key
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

  const handlePrint = () => {
    if (!iframeRef.current) return;
    try {
      iframeRef.current.contentWindow?.focus();
      iframeRef.current.contentWindow?.print();
    } catch {
      // If cross-origin restrictions block iframe printing, open new tab with print
      if (url) {
        const w = window.open(url, "_blank");
        w?.focus();
      }
    }
  };

  const handleOpenNewTab = () => {
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const handleDownload = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className={`bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 overflow-hidden flex flex-col transition-all duration-200 ${
          isMaximized
            ? "w-full h-full max-w-none max-h-none rounded-none sm:rounded-none"
            : "w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh]"
        }`}
      >
        {/* Banded Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} flex items-center justify-center font-bold shrink-0`}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {title}
                </h3>
                {isMerged !== undefined && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                      isMerged
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                    }`}
                  >
                    {isMerged ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Merged Data</span>
                      </>
                    ) : (
                      <span>Boilerplate</span>
                    )}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-2">
            {url && !isLoading && (
              <>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold shadow-xs transition-colors"
                  title="Print PDF"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Print</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold shadow-xs transition-colors"
                  title="Download PDF file"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Download</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenNewTab}
                  className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  title="Open in new browser tab"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors hidden sm:inline-flex"
              title={isMaximized ? "Restore window" : "Maximize window"}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors ml-1"
              title="Close preview (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PDF Frame / Loading / Error Container */}
        <div className="flex-1 relative bg-slate-100 dark:bg-slate-950/80 overflow-hidden flex items-center justify-center">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Loader2 className={`w-8 h-8 ${themeConfig.textAccent} animate-spin`} />
              <div className="font-semibold text-sm text-slate-700 dark:text-slate-200">
                Generating & Converting PDF Document...
              </div>
              <p className="text-xs text-slate-400 max-w-sm">
                Merging employee data fields and compiling contract layout via headless conversion.
              </p>
            </div>
          ) : errorMessage ? (
            <div className="flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center font-bold">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Unable to load document preview
              </div>
              <p className="text-xs text-rose-600 dark:text-rose-400 max-w-md">
                {errorMessage}
              </p>
            </div>
          ) : url ? (
            <>
              {iframeLoading && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100/90 dark:bg-slate-900/90 backdrop-blur-xs space-y-2">
                  <Loader2 className={`w-6 h-6 ${themeConfig.textAccent} animate-spin`} />
                  <span className="text-xs font-semibold text-slate-500">Rendering preview...</span>
                </div>
              )}
              <iframe
                ref={iframeRef}
                src={`${url}#toolbar=1&navpanes=0&view=FitH`}
                onLoad={() => setIframeLoading(false)}
                className="w-full h-full border-0 bg-white"
                title={title}
              />
            </>
          ) : (
            <div className="text-xs text-slate-400">No document URL provided.</div>
          )}
        </div>

        {/* Subtle Footer Bar */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 font-mono">
          <span className="truncate">File: {filename}</span>
          <span className="shrink-0 hidden sm:inline">Use mouse wheel or toolbar to zoom and navigate pages</span>
        </div>
      </div>
    </div>
  );
}
