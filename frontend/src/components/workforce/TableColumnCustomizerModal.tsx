"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useTranslations } from "next-intl";
import {
  X,
  Columns,
  Search,
  Check,
  RotateCcw,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Save,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useSaveUserTableSettingMutation, useResetUserTableSettingMutation } from "@/hooks/useUserSettings";
import {
  getStoredTableColumnVisibility,
  setStoredTableColumnVisibility,
  removeStoredTableColumnVisibility,
} from "@/lib/api/userSettings";

export interface ColumnOption {
  id: string;
  label: string;
  category?: "core" | "org" | "employment" | "contact" | "allowance";
  description?: string;
  isMandatory?: boolean;
}

interface TableColumnCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tableKey: string;
  columns: ColumnOption[];
  visibleColumns: Record<string, boolean>;
  onVisibilityChange: (updated: Record<string, boolean>) => void;
  onSavedToast?: (msg: string) => void;
}

function getCategoryLabels(t: (key: string) => string): Record<string, string> {
  return {
    core: t("core"),
    org: t("org"),
    employment: t("employment"),
    allowance: t("allowance"),
    contact: t("contact"),
  };
}

export default function TableColumnCustomizerModal({
  isOpen,
  onClose,
  tableKey,
  columns,
  visibleColumns,
  onVisibilityChange,
  onSavedToast,
}: TableColumnCustomizerModalProps) {
  const tCategories = useTranslations("workforce.categories");
  const categoryLabels = useMemo(() => getCategoryLabels(tCategories), [tCategories]);
  const { themeConfig } = useThemeConfig();

  const saveMutation = useSaveUserTableSettingMutation();
  const resetMutation = useResetUserTableSettingMutation();

  useScrollLock(isOpen);

  const [localVisibility, setLocalVisibility] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  useEffect(() => {
    if (isOpen) {
      const stored = getStoredTableColumnVisibility(tableKey);
      const initial = stored ? { ...visibleColumns, ...stored } : { ...visibleColumns };
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalVisibility(initial);
      setSearchTerm("");
      setSelectedCategory("ALL");
    }
  }, [isOpen, tableKey, visibleColumns]);

  const filteredColumns = useMemo(() => {
    return columns.filter((col) => {
      const matchesSearch =
        col.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        col.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (col.description && col.description.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesCat = selectedCategory === "ALL" || (col.category || "core") === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [columns, searchTerm, selectedCategory]);

  if (!isOpen) return null;

  const visibleCount = columns.filter((c) => localVisibility[c.id] !== false).length;

  const handleToggle = (colId: string, mandatory?: boolean) => {
    if (mandatory) return;
    setLocalVisibility((prev) => {
      const current = prev[colId] !== false;
      return {
        ...prev,
        [colId]: !current,
      };
    });
  };

  const handleSelectAll = () => {
    const updated: Record<string, boolean> = {};
    columns.forEach((c) => {
      updated[c.id] = true;
    });
    setLocalVisibility(updated);
  };

  const handleDeselectAll = () => {
    const updated: Record<string, boolean> = {};
    columns.forEach((c) => {
      updated[c.id] = !!c.isMandatory;
    });
    setLocalVisibility(updated);
  };

  const handleResetDefault = () => {
    removeStoredTableColumnVisibility(tableKey);
    resetMutation.mutate(tableKey, {
      onSuccess: () => {
        const defaultState: Record<string, boolean> = {};
        columns.forEach((c) => {
          defaultState[c.id] = true;
        });
        setLocalVisibility(defaultState);
        onVisibilityChange(defaultState);
        if (onSavedToast) onSavedToast("Reset table columns to factory defaults.");
      },
    });
  };

  const handleSaveAndApply = () => {
    // Apply immediate local table state & sync to local storage
    onVisibilityChange(localVisibility);
    setStoredTableColumnVisibility(tableKey, localVisibility);

    const visibleCols = columns.filter((c) => localVisibility[c.id] !== false).map((c) => c.id);
    const hiddenCols = columns.filter((c) => localVisibility[c.id] === false).map((c) => c.id);

    saveMutation.mutate(
      {
        table_key: tableKey,
        visible_columns: visibleCols,
        hidden_columns: hiddenCols,
        column_order: columns.map((c) => c.id),
      },
      {
        onSuccess: () => {
          if (onSavedToast) onSavedToast("Saved column preferences to your user profile.");
          onClose();
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error ? err.message : "Failed to persist column preferences";
          if (onSavedToast) onSavedToast(msg);
          onClose();
        },
      }
    );
  };

  const isPending = saveMutation.isPending || resetMutation.isPending;

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] overflow-hidden shadow-2xl space-y-0 animate-in fade-in zoom-in-95 duration-150 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
              <Columns className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                Customize Table Columns
                <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                  {visibleCount} of {columns.length} Visible
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose which data columns appear on your table and save to your user profile.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isPending}
            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search column names..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Quick Toggle Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSelectAll}
              className="px-2.5 py-1 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={handleDeselectAll}
              className="px-2.5 py-1 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              Deselect All
            </button>
            <button
              type="button"
              onClick={handleResetDefault}
              disabled={isPending}
              className="px-2.5 py-1 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
              title="Reset to system defaults"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Column List */}
        <div className="p-4 overflow-y-auto space-y-2 flex-1 divide-y divide-slate-100 dark:divide-slate-900">
          {filteredColumns.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No columns match &quot;{searchTerm}&quot;.
            </div>
          ) : (
            filteredColumns.map((col) => {
              const isVisible = localVisibility[col.id] !== false;
              const isMandatory = !!col.isMandatory;

              return (
                <div
                  key={col.id}
                  onClick={() => handleToggle(col.id, isMandatory)}
                  className={`pt-2 first:pt-0 flex items-center justify-between p-2.5 rounded-lg border transition-all cursor-pointer select-none ${
                    isVisible
                      ? "bg-slate-50/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800"
                      : "bg-white dark:bg-slate-950 border-transparent opacity-60 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                        isVisible
                          ? `${themeConfig.bgButton} text-white border-transparent`
                          : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      }`}
                    >
                      {isVisible && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {col.label}
                        </span>
                        {isMandatory && (
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-0.5">
                            <Lock className="w-2.5 h-2.5" />
                            Required
                          </span>
                        )}
                        {col.category && (
                          <span className="text-[9px] font-mono text-slate-400">
                            ({categoryLabels[col.category] || col.category})
                          </span>
                        )}
                      </div>
                      {col.description && (
                        <p className="text-[11px] text-slate-400 mt-0.5">{col.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isVisible ? (
                      <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" />
                        Visible
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                        <EyeOff className="w-3.5 h-3.5" />
                        Hidden
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between shrink-0 text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Settings automatically sync to your user profile on save.
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-3.5 py-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAndApply}
              disabled={isPending}
              className={`px-4 py-1.5 rounded font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center gap-1.5 shadow-xs cursor-pointer`}
            >
              {isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Apply & Save Profile</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
