import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

export function formatCurrency(
  amount: number | string | null | undefined,
  currency = "USD",
  options?: { showFraction?: boolean }
): string {
  if (amount === null || amount === undefined || amount === "") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(0);
  }

  let num: number;
  if (typeof amount === "number") {
    num = amount;
  } else {
    // Strip existing currency symbols, commas, and suffixes like '/ mo'
    const cleaned = String(amount).replace(/[^0-9.-]+/g, "");
    num = parseFloat(cleaned);
  }

  if (isNaN(num)) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    }).format(0);
  }

  const hasFraction = num % 1 !== 0;
  const showFraction = options?.showFraction ?? hasFraction;

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: showFraction ? 2 : 0,
    minimumFractionDigits: showFraction ? 2 : 0,
  }).format(num);
}

export function maskPii(val: string, showUnmasked = false): string {
  if (!val) return "";
  if (showUnmasked) return val;
  if (val.length <= 4) return "••••";
  return "••••••••" + val.slice(-4);
}
