export type ThemeColor = "blue" | "emerald" | "amber" | "indigo";

export interface ThemeConfig {
  id: ThemeColor;
  name: string;
  dotColor: string;
  bgButton: string;
  bgButtonHover: string;
  textAccent: string;
  borderAccent: string;
  bgSoft: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  ringFocus: string;
}

export const THEME_CONFIGS: Record<ThemeColor, ThemeConfig> = {
  blue: {
    id: "blue",
    name: "Industrial Blue (NetSuite)",
    dotColor: "bg-blue-600",
    bgButton: "bg-blue-600",
    bgButtonHover: "hover:bg-blue-500",
    textAccent: "text-blue-600 dark:text-blue-400",
    borderAccent: "border-blue-500/30",
    bgSoft: "bg-blue-500/10 dark:bg-blue-500/15",
    badgeBg: "bg-blue-500/10 dark:bg-blue-500/15",
    badgeText: "text-blue-700 dark:text-blue-300",
    badgeBorder: "border-blue-500/30",
    ringFocus: "focus:border-blue-500/60 focus:ring-blue-500/30",
  },
  emerald: {
    id: "emerald",
    name: "Emerald Factory",
    dotColor: "bg-emerald-600",
    bgButton: "bg-emerald-600",
    bgButtonHover: "hover:bg-emerald-500",
    textAccent: "text-emerald-600 dark:text-emerald-400",
    borderAccent: "border-emerald-500/30",
    bgSoft: "bg-emerald-500/10 dark:bg-emerald-500/15",
    badgeBg: "bg-emerald-500/10 dark:bg-emerald-500/15",
    badgeText: "text-emerald-700 dark:text-emerald-300",
    badgeBorder: "border-emerald-500/30",
    ringFocus: "focus:border-emerald-500/60 focus:ring-emerald-500/30",
  },
  amber: {
    id: "amber",
    name: "Safety Amber",
    dotColor: "bg-amber-600",
    bgButton: "bg-amber-600",
    bgButtonHover: "hover:bg-amber-500",
    textAccent: "text-amber-600 dark:text-amber-400",
    borderAccent: "border-amber-500/30",
    bgSoft: "bg-amber-500/10 dark:bg-amber-500/15",
    badgeBg: "bg-amber-500/10 dark:bg-amber-500/15",
    badgeText: "text-amber-700 dark:text-amber-300",
    badgeBorder: "border-amber-500/30",
    ringFocus: "focus:border-amber-500/60 focus:ring-amber-500/30",
  },
  indigo: {
    id: "indigo",
    name: "Enterprise Indigo",
    dotColor: "bg-indigo-600",
    bgButton: "bg-indigo-600",
    bgButtonHover: "hover:bg-indigo-500",
    textAccent: "text-indigo-600 dark:text-indigo-400",
    borderAccent: "border-indigo-500/30",
    bgSoft: "bg-indigo-500/10 dark:bg-indigo-500/15",
    badgeBg: "bg-indigo-500/10 dark:bg-indigo-500/15",
    badgeText: "text-indigo-700 dark:text-indigo-300",
    badgeBorder: "border-indigo-500/30",
    ringFocus: "focus:border-indigo-500/60 focus:ring-indigo-500/30",
  },
};
