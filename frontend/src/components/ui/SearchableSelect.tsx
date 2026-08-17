"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export interface SearchableSelectOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

/**
 * Generic type-to-filter combobox — the app had no searchable dropdown anywhere before this (every
 * picker elsewhere is a plain native <select>). Filtering is client-side against the full options
 * list passed in; that's fine at this app's scale (tens of plants/departments, not thousands) and
 * avoids a debounced server round-trip for what's a small, already-loaded reference list. The
 * component only ever emits an option's `id` — callers must never treat the typed query text as a
 * value, since letting a free-typed string stand in for a real selection is exactly what this
 * component exists to prevent (e.g. Department's Plant field: the value submitted must be a real
 * plants.id, never whatever the user typed).
 */
export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Search…",
  emptyMessage = "No matches",
  disabled = false,
  className = "",
  id,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => options.find((o) => o.id === value), [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.sublabel?.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightedIndex(0);
  }, [query, isOpen]);

  const openDropdown = () => {
    if (disabled) return;
    setIsOpen(true);
    setQuery("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const selectOption = (optionId: string) => {
    onChange(optionId);
    setIsOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = filtered[highlightedIndex];
      if (opt) selectOption(opt.id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setQuery("");
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {isOpen ? (
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            id={id}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-blue-500 rounded-md pl-8 pr-2 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
          />
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={openDropdown}
          className={`w-full flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md p-2 text-xs text-left focus:outline-none focus:border-blue-500 transition-colors ${
            disabled ? "opacity-60 cursor-not-allowed" : "hover:border-slate-400 dark:hover:border-slate-600"
          } ${selected ? "text-slate-900 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}
        >
          <span className="truncate" title={selected ? `${selected.label}${selected.sublabel ? ` · ${selected.sublabel}` : ""}` : placeholder}>
            {selected ? (
              <>
                {selected.label}
                {selected.sublabel && <span className="text-slate-400 dark:text-slate-500"> · {selected.sublabel}</span>}
              </>
            ) : (
              placeholder
            )}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {selected && !disabled && (
              <X
                className="w-3.5 h-3.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                }}
              />
            )}
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </span>
        </button>
      )}

      {isOpen && (
        <div className="absolute z-20 mt-1 w-full max-h-56 overflow-y-auto bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md shadow-lg py-1">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-400 dark:text-slate-500">{emptyMessage}</div>
          ) : (
            filtered.map((opt, idx) => (
              <div
                key={opt.id}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectOption(opt.id);
                }}
                onMouseEnter={() => setHighlightedIndex(idx)}
                className={`px-3 py-1.5 text-xs cursor-pointer flex items-center justify-between gap-2 ${
                  idx === highlightedIndex ? "bg-blue-50 dark:bg-blue-500/10" : ""
                }`}
              >
                <span className="truncate text-slate-800 dark:text-slate-200" title={`${opt.label}${opt.sublabel ? ` · ${opt.sublabel}` : ""}`}>
                  {opt.label}
                  {opt.sublabel && <span className="text-slate-400 dark:text-slate-500"> · {opt.sublabel}</span>}
                </span>
                {opt.id === value && <Check className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
