import React from "react";
import { Check } from "lucide-react";

/**
 * Formats enum or raw database strings to title case without underscores ('_').
 * e.g. "SYSTEM_ADMIN" -> "System Admin"
 *      "IS_ACTIVE" -> "Is Active"
 *      "BASIC_WAGE" -> "Basic Wage"
 */
export function formatLabel(text: string | null | undefined): string {
  if (!text) return "";
  if (text === "department_id") return "Department";
  if (text === "plant_id") return "Plant";
  if (text === "display_order_no") return "Display Order";
  if (text === "capacity") return "Capacity (Operator)";
  if (text === "other_name") return "Other Name (Khmer / Chinese Name)";
  if (text === "fee" || text === "contribute_fee") return "Monthly Fee ($)";
  if (text === "base_wage") return "Base Basic Wage ($)";
  return text
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Checks if a value represents a boolean true state.
 */
export function isTrueValue(val: unknown): boolean {
  if (val === true) return true;
  if (typeof val === "string") {
    const s = val.trim().toUpperCase();
    return s === "TRUE" || s === "YES" || s === "1" || s === "ACTIVE" || s === "ONLINE";
  }
  if (typeof val === "number") return val === 1;
  return false;
}

/**
 * Checks if a value represents a boolean false state.
 */
export function isFalseValue(val: unknown): boolean {
  if (val === false) return true;
  if (typeof val === "string") {
    const s = val.trim().toUpperCase();
    return s === "FALSE" || s === "NO" || s === "0" || s === "INACTIVE" || s === "OFFLINE";
  }
  if (typeof val === "number") return val === 0;
  return false;
}

/**
 * Renders a green Check vector icon for true values, and a blank empty space for false values.
 */
export function renderBooleanCheckVector(val: unknown): React.ReactNode {
  if (isTrueValue(val)) {
    return (
      <span className="inline-flex items-center justify-center p-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
        <Check className="w-3.5 h-3.5 stroke-[3]" />
      </span>
    );
  }
  if (isFalseValue(val)) {
    return null; // Blank representation for false
  }
  return String(val ?? "");
}
