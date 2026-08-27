"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Users,
  CalendarDays,
  Clock,
  CircleDollarSign,
  ShieldCheck,
  BarChart3,
  Smartphone,
  Factory,
  Boxes,
  PanelLeftClose,
  PanelLeftOpen,
  Building,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";

const NAV_ITEMS = [
  { navKey: "coreShared", href: "/core-shared", icon: Boxes, badge: "12 items" },
  { navKey: "workforce", href: "/workforce", icon: Users, badge: "2,412" },
  { navKey: "contracts", href: "/workforce/contracts", icon: FileText, badge: "Renew" },
  { navKey: "roster", href: "/roster", icon: CalendarDays, badge: "MOD-02" },
  { navKey: "timeAttendance", href: "#", icon: Clock, badge: "5 Anom" },
  { navKey: "payroll", href: "#", icon: CircleDollarSign },
  { navKey: "compliance", href: "#", icon: ShieldCheck, badge: "2 Expiring" },
  { navKey: "analytics", href: "#", icon: BarChart3 },
  { navKey: "essKiosk", href: "#", icon: Smartphone },
];

export default function Sidebar() {
  const pathname = usePathname();
  const t = useTranslations("sidebar");
  const { isSidebarCollapsed, toggleSidebarCollapsed } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();

  return (
    <aside
      className={cn(
        "bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col h-screen select-none shrink-0 transition-all duration-200 relative z-30",
        isSidebarCollapsed ? "w-16" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div className="h-14 px-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
        {isSidebarCollapsed ? (
          <div className="w-full flex items-center justify-center">
            <button
              onClick={toggleSidebarCollapsed}
              title={t("expand")}
              aria-label={t("expand")}
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center transition-all group relative",
                themeConfig.bgSoft,
                themeConfig.textAccent
              )}
            >
              <Factory className="w-4 h-4 transition-transform group-hover:scale-110" />
              <div className="absolute inset-0 bg-slate-900/10 dark:bg-white/10 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <PanelLeftOpen className="w-4 h-4 text-slate-800 dark:text-slate-100" />
              </div>
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-lg ${themeConfig.bgButton} flex items-center justify-center text-white shadow-xs shrink-0`}>
                <Factory className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="font-semibold text-slate-900 dark:text-slate-100 text-xs tracking-wide truncate">
                  Factory HRMS
                </h1>
                <p className={`text-[9px] font-mono ${themeConfig.textAccent} uppercase tracking-wider truncate`}>
                  Enterprise ERP v1.1
                </p>
              </div>
            </div>

            {/* Collapse Icon Button */}
            <button
              onClick={toggleSidebarCollapsed}
              title={t("collapse")}
              aria-label={t("collapse")}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Navigation Links */}
      <nav className={cn("flex-1 py-3 space-y-1 overflow-y-auto", isSidebarCollapsed ? "px-2" : "px-3")}>
        {!isSidebarCollapsed && (
          <div className="px-2 pb-1.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {t("coreModules")}
          </div>
        )}

        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href) && item.href !== "#";
          const Icon = item.icon;
          const label = t(`nav.${item.navKey}`);

          if (isSidebarCollapsed) {
            return (
              <div key={item.navKey} className="relative group flex justify-center">
                <Link
                  href={item.href}
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                    isActive
                      ? `${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent} shadow-2xs`
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                  )}
                >
                  <Icon className={cn("w-4 h-4", isActive ? themeConfig.textAccent : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200")} />
                </Link>

                {/* Floating Tooltip in Mini Mode */}
                <div className="fixed left-16 ml-2 z-50 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 py-1.5 px-3 bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xl border border-slate-700 whitespace-nowrap flex items-center gap-2">
                  <span>{label}</span>
                  {item.badge && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-700 dark:bg-slate-700 text-slate-200">
                      {item.badge}
                    </span>
                  )}
                </div>
              </div>
            );
          }

          return (
            <Link
              key={item.navKey}
              href={item.href}
              className={cn(
                "flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors group",
                isActive
                  ? `${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60"
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0 transition-colors",
                    isActive ? themeConfig.textAccent : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                  )}
                />
                <span className="truncate">{label}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {item.badge && (
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded font-mono font-medium",
                      isActive
                        ? `${themeConfig.badgeBg} ${themeConfig.badgeText}`
                        : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className={cn("p-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40", isSidebarCollapsed ? "flex justify-center" : "")}>
        {isSidebarCollapsed ? (
          <div
            title="Active Tenant: VN-Factory-Plant-01"
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <Building className="w-4 h-4" />
          </div>
        ) : (
          <div className="bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-lg p-2 flex items-center justify-between">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                {t("activeTenant")}
              </p>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                VN-Factory-Plant-01
              </p>
            </div>
            <button
              onClick={toggleSidebarCollapsed}
              title="Mini Sidebar mode"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
