import React from "react";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: "solid" | "outline";
  className?: string;
}

/** Small status/label pill — matches the inline badge styling already used ad hoc across the
 *  workforce tabs (e.g. CompensationHistoryTab's "CURRENT ACTIVE" badge), pulled into one shared
 *  component instead of restyling per call site. */
export function Badge({ children, variant = "solid", className = "" }: BadgeProps) {
  const base = "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold";
  const variantClass =
    variant === "outline"
      ? "border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300";
  return <span className={`${base} ${variantClass} ${className}`}>{children}</span>;
}

export default Badge;
