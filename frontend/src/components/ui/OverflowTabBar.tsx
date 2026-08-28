"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface OverflowTabBarProps<T> {
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
  renderOverflowItem: (item: T, close: () => void) => React.ReactNode;
  isItemActive?: (item: T) => boolean;
  className?: string;
  /** Tailwind gap class (e.g. "gap-1") applied between items — must match `gapPx` for accurate measurement. */
  gapClassName?: string;
  gapPx?: number;
  moreLabel?: string;
  moreButtonClassName?: string;
  menuClassName?: string;
}

export default function OverflowTabBar<T>({
  items,
  getKey,
  renderItem,
  renderOverflowItem,
  isItemActive,
  className,
  gapClassName,
  gapPx = 0,
  moreLabel = "More",
  moreButtonClassName,
  menuClassName,
}: OverflowTabBarProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureItemsRef = useRef<HTMLDivElement>(null);
  const measureMoreRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(items.length);
  const [isOpen, setIsOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measureItems = measureItemsRef.current;
    const measureMore = measureMoreRef.current;
    if (!container || !measureItems || !measureMore) return;

    function recalc() {
      const containerWidth = container!.clientWidth;
      const itemEls = Array.from(measureItems!.children) as HTMLElement[];
      const moreWidth = measureMore!.offsetWidth;

      let total = 0;
      let count = itemEls.length;
      for (let i = 0; i < itemEls.length; i++) {
        total += itemEls[i].offsetWidth + (i > 0 ? gapPx : 0);
        const isLast = i === itemEls.length - 1;
        const budget = isLast ? containerWidth : containerWidth - moreWidth;
        if (total > budget) {
          count = i;
          break;
        }
      }
      setVisibleCount(Math.max(count, 0));
    }

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(container);
    return () => ro.disconnect();
  }, [items]);

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(e: PointerEvent) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  const visibleItems = items.slice(0, visibleCount);
  const overflowItems = items.slice(visibleCount);
  const hasActiveOverflow = isItemActive ? overflowItems.some(isItemActive) : false;

  return (
    <div ref={containerRef} className={cn("relative flex min-w-0 items-center", className)}>
      {/* Hidden measurement copies — same markup, used only to read natural widths. */}
      <div ref={measureItemsRef} aria-hidden className={cn("pointer-events-none invisible absolute left-0 top-0 flex items-center", gapClassName)}>
        {items.map((item) => (
          <div key={getKey(item)}>{renderItem(item)}</div>
        ))}
      </div>
      <div ref={measureMoreRef} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 flex items-center">
        <MoreButton label={moreLabel} className={moreButtonClassName} active={false} onClick={() => {}} />
      </div>

      <div className={cn("flex min-w-0 items-center overflow-hidden", gapClassName)}>
        {visibleItems.map((item) => (
          <React.Fragment key={getKey(item)}>{renderItem(item)}</React.Fragment>
        ))}
      </div>

      {overflowItems.length > 0 && (
        <div ref={menuWrapRef} className="relative shrink-0">
          <MoreButton
            label={moreLabel}
            className={moreButtonClassName}
            active={hasActiveOverflow}
            onClick={() => setIsOpen((v) => !v)}
          />
          {isOpen && (
            <div
              className={cn(
                "absolute right-0 top-full z-30 mt-1 min-w-[10rem] overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900",
                menuClassName
              )}
            >
              {overflowItems.map((item) => (
                <React.Fragment key={getKey(item)}>{renderOverflowItem(item, () => setIsOpen(false))}</React.Fragment>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MoreButton({
  label,
  active,
  onClick,
  className,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex shrink-0 items-center gap-1 whitespace-nowrap px-3 py-2 text-xs font-semibold transition-colors",
        active
          ? "text-slate-900 dark:text-slate-100"
          : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200",
        className
      )}
    >
      {label}
      <ChevronDown className="h-3.5 w-3.5" />
    </button>
  );
}
