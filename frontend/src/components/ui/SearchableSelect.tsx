"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  // The dropdown panel is rendered through a portal into document.body (see the render below) and
  // positioned with `fixed` coordinates computed from the trigger's real screen position — it does
  // NOT live inside this component's own DOM subtree. That's required, not cosmetic: an ordinary
  // `absolute`-positioned child gets clipped by the nearest `overflow` ancestor (every form modal in
  // this app wraps its fields in an `overflow-y-auto` scroll container), so a control near the
  // bottom of that container would open a dropdown that's technically there but invisible/
  // unreachable until the modal itself is scrolled — a portal escapes that clipping entirely.
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  // Keep in sync with the dropdown panel's max-h-56 (224px) below, plus a little breathing room —
  // used only to decide open direction, not as a hard layout constraint.
  const DROPDOWN_MAX_HEIGHT = 240;

  const computeDropdownPosition = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < DROPDOWN_MAX_HEIGHT && spaceAbove > spaceBelow;
    setDropdownStyle(
      openUpward
        ? { position: "fixed", left: rect.left, width: rect.width, bottom: window.innerHeight - rect.top + 4 }
        : { position: "fixed", left: rect.left, width: rect.width, top: rect.bottom + 4 }
    );
  };

  const selected = useMemo(() => options.find((o) => o.id === value), [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.sublabel?.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      const insideTrigger = containerRef.current?.contains(target);
      const insideDropdown = dropdownRef.current?.contains(target);
      if (!insideTrigger && !insideDropdown) {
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

  // Keep the portal-rendered dropdown aligned with the trigger while open — the modal it lives in
  // (or the page itself) can scroll or resize without closing the dropdown, and since the panel is
  // no longer a DOM descendant of the trigger (it's portaled to document.body), its position has to
  // be tracked explicitly rather than falling out naturally from normal document flow. `capture:
  // true` on the scroll listener is required to catch scroll events from the modal's own inner
  // scroll container, not just window-level scrolling — scroll events don't bubble, only capture.
  useEffect(() => {
    if (!isOpen) return;
    computeDropdownPosition();
    window.addEventListener("scroll", computeDropdownPosition, true);
    window.addEventListener("resize", computeDropdownPosition);
    return () => {
      window.removeEventListener("scroll", computeDropdownPosition, true);
      window.removeEventListener("resize", computeDropdownPosition);
    };
  }, [isOpen]);

  const openDropdown = () => {
    if (disabled) return;
    // Computed synchronously here (not left to the effect below) so dropdownStyle is already
    // correct on the very first render where isOpen becomes true — React batches this with
    // setIsOpen into the same commit. Relying solely on the effect left a one-frame gap on the
    // very first open of a given instance (dropdownStyle still at its {} initial value, so the
    // portaled panel briefly rendered unpositioned at the top of <body> before snapping into
    // place); a second open didn't show it only because dropdownStyle still held last time's
    // value going in.
    computeDropdownPosition();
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

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={dropdownRef}
            style={dropdownStyle}
            className="z-50 max-h-56 overflow-y-auto bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md shadow-lg py-1"
          >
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
          </div>,
          document.body
        )}
    </div>
  );
}
