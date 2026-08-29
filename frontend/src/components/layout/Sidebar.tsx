"use client";

import React, { useState } from "react";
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
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";

type NavItem = {
  navKey: string;
  href: string;
  /** Action-queue badge only (renewals, etc.) — not vanity counts. */
  badge?: string;
};

type NavSection = {
  sectionKey: string;
  items: NavItem[];
};

type NavModule = {
  navKey: string;
  /** Landing href when the module has no children, or default entry for the module root. */
  href: string;
  icon: LucideIcon;
  badge?: string;
  sections?: NavSection[];
};

const NAV_MODULES: NavModule[] = [
  { navKey: "coreShared", href: "/core-shared", icon: Boxes },
  {
    navKey: "workforce",
    href: "/workforce",
    icon: Users,
    sections: [
      {
        sectionKey: "people",
        items: [
          { navKey: "employeeList", href: "/workforce" },
          { navKey: "terminations", href: "/workforce/terminations" },
          { navKey: "positionCompensation", href: "/workforce/positions-compensation" },
          { navKey: "employeeUnions", href: "/workforce/unions" },
          { navKey: "employeeDocuments", href: "/workforce/documents" },
          { navKey: "employeeFamily", href: "/workforce/family" },
        ],
      },
      {
        sectionKey: "contracts",
        items: [
          { navKey: "employeeContractList", href: "/workforce/employee-contracts" },
          { navKey: "contractEvaluation", href: "/workforce/contracts", badge: "Renew" },
        ],
      },
      {
        sectionKey: "organization",
        items: [{ navKey: "transfers", href: "/workforce/transfers" }],
      },
      {
        sectionKey: "conductGrowth",
        items: [
          { navKey: "disciplinary", href: "/workforce/disciplinary" },
          { navKey: "training", href: "/workforce/training" },
        ],
      },
    ],
  },
  { navKey: "roster", href: "/roster", icon: CalendarDays, badge: "MOD-02" },
  { navKey: "timeAttendance", href: "#", icon: Clock, badge: "5 Anom" },
  { navKey: "payroll", href: "#", icon: CircleDollarSign },
  { navKey: "compliance", href: "#", icon: ShieldCheck, badge: "2 Expiring" },
  { navKey: "analytics", href: "#", icon: BarChart3 },
  { navKey: "essKiosk", href: "#", icon: Smartphone },
];

function pathMatches(pathname: string, href: string): boolean {
  if (!href || href === "#") return false;
  if (pathname === href) return true;
  return pathname.startsWith(href + "/");
}

/** Among siblings, the longest matching href wins so `/workforce/contracts` does not
 *  also light up Employee List (`/workforce`). */
function bestMatchingItem(pathname: string, items: NavItem[]): NavItem | null {
  let best: NavItem | null = null;
  for (const item of items) {
    if (!pathMatches(pathname, item.href)) continue;
    if (!best || item.href.length > best.href.length) best = item;
  }
  return best;
}

function allSectionItems(mod: NavModule): NavItem[] {
  return (mod.sections ?? []).flatMap((s) => s.items);
}

function isModuleActive(pathname: string, mod: NavModule): boolean {
  if (mod.sections?.length) {
    return bestMatchingItem(pathname, allSectionItems(mod)) !== null;
  }
  return pathMatches(pathname, mod.href);
}

function isChildActive(pathname: string, mod: NavModule, item: NavItem): boolean {
  const best = bestMatchingItem(pathname, allSectionItems(mod));
  return best?.href === item.href;
}

function BadgePill({
  badge,
  active,
  themeConfig,
  compact,
}: {
  badge: string;
  active?: boolean;
  themeConfig: ReturnType<typeof useThemeConfig>["themeConfig"];
  compact?: boolean;
}) {
  return (
    <span
      className={cn(
        "font-mono font-medium rounded",
        compact ? "text-[10px] px-1.5 py-0.5" : "text-[10px] px-1.5 py-0.5",
        active
          ? `${themeConfig.badgeBg} ${themeConfig.badgeText}`
          : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
      )}
    >
      {badge}
    </span>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const t = useTranslations("sidebar");
  const { isSidebarCollapsed, toggleSidebarCollapsed } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();
  /** Manual expand/collapse override; `undefined` falls back to auto-open when the route is under the module. */
  const [userOverride, setUserOverride] = useState<Record<string, boolean>>({});
  const [flyoutKey, setFlyoutKey] = useState<string | null>(null);

  const toggleExpanded = (navKey: string, currentlyOpen: boolean) => {
    setUserOverride((prev) => ({ ...prev, [navKey]: !currentlyOpen }));
  };

  /** Entering a module via its root link should always reveal children (clears a prior collapse). */
  const openModule = (navKey: string) => {
    setUserOverride((prev) => ({ ...prev, [navKey]: true }));
  };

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

      <nav className={cn("flex-1 py-3 space-y-1 overflow-y-auto", isSidebarCollapsed ? "px-2" : "px-3")}>
        {!isSidebarCollapsed && (
          <div className="px-2 pb-1.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {t("coreModules")}
          </div>
        )}

        {NAV_MODULES.map((mod) => {
          const Icon = mod.icon;
          const label = t(`nav.${mod.navKey}`);
          const moduleActive = isModuleActive(pathname, mod);
          const hasChildren = Boolean(mod.sections?.length);
          // When the route is under this module, default open unless the user explicitly collapsed.
          // When elsewhere, only open if the user explicitly expanded (browsing the tree).
          const isOpen = moduleActive
            ? userOverride[mod.navKey] !== false
            : userOverride[mod.navKey] === true;

          if (isSidebarCollapsed) {
            const showFlyout = flyoutKey === mod.navKey;
            return (
              <div
                key={mod.navKey}
                className="relative flex justify-center"
                onMouseEnter={() => setFlyoutKey(mod.navKey)}
                onMouseLeave={() => setFlyoutKey((k) => (k === mod.navKey ? null : k))}
              >
                <Link
                  href={mod.href}
                  onClick={() => hasChildren && openModule(mod.navKey)}
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                    moduleActive
                      ? `${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent} shadow-2xs`
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                  )}
                  aria-label={label}
                >
                  <Icon
                    className={cn(
                      "w-4 h-4",
                      moduleActive
                        ? themeConfig.textAccent
                        : "text-slate-400 dark:text-slate-500"
                    )}
                  />
                </Link>

                {showFlyout && hasChildren && (
                  <>
                    {/* Bridge gap between icon and panel so mouseLeave does not fire mid-move */}
                    <div className="absolute left-full top-0 z-40 h-full min-h-10 w-2" aria-hidden />
                    <div className="absolute left-full top-0 z-50 ml-1 py-2 min-w-[200px] max-w-[260px] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-medium rounded-xl shadow-xl border border-slate-200 dark:border-slate-700">
                      <div className="px-3 pb-1.5 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between gap-2">
                        <span className="truncate">{label}</span>
                        {mod.badge && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {mod.badge}
                          </span>
                        )}
                      </div>
                      <div className="px-1.5 space-y-2">
                        {mod.sections!.map((section) => (
                          <div key={section.sectionKey}>
                            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              {t(`sections.${section.sectionKey}`)}
                            </div>
                            <div className="space-y-0.5">
                              {section.items.map((item) => {
                                const childActive = isChildActive(pathname, mod, item);
                                return (
                                  <Link
                                    key={item.navKey}
                                    href={item.href}
                                    onClick={() => {
                                      openModule(mod.navKey);
                                      setFlyoutKey(null);
                                    }}
                                    className={cn(
                                      "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg transition-colors",
                                      childActive
                                        ? `${themeConfig.bgSoft} ${themeConfig.textAccent}`
                                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    )}
                                  >
                                    <span className="truncate">{t(`nav.${item.navKey}`)}</span>
                                    {item.badge && (
                                      <BadgePill badge={item.badge} active={childActive} themeConfig={themeConfig} />
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {showFlyout && !hasChildren && (
                  <div className="absolute left-full top-1 z-50 ml-2 pointer-events-none py-1.5 px-3 bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xl border border-slate-700 whitespace-nowrap flex items-center gap-2">
                    <span>{label}</span>
                    {mod.badge && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-700 text-slate-200">
                        {mod.badge}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          }

          if (!hasChildren) {
            return (
              <Link
                key={mod.navKey}
                href={mod.href}
                className={cn(
                  "flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors group",
                  moduleActive
                    ? `${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0 transition-colors",
                      moduleActive
                        ? themeConfig.textAccent
                        : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                    )}
                  />
                  <span className="truncate">{label}</span>
                </div>
                {mod.badge && <BadgePill badge={mod.badge} active={moduleActive} themeConfig={themeConfig} />}
              </Link>
            );
          }

          return (
            <div key={mod.navKey} className="space-y-0.5">
              <div
                className={cn(
                  "flex items-center rounded-lg text-xs font-medium transition-colors group",
                  moduleActive
                    ? `${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                )}
              >
                <Link
                  href={mod.href}
                  onClick={() => openModule(mod.navKey)}
                  className="flex flex-1 items-center gap-2.5 min-w-0 px-3 py-2 rounded-lg"
                >
                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0",
                      moduleActive
                        ? themeConfig.textAccent
                        : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300"
                    )}
                  />
                  <span className="truncate">{label}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleExpanded(mod.navKey, isOpen)}
                  aria-expanded={isOpen}
                  aria-label={isOpen ? t("collapseModule") : t("expandModule")}
                  className="px-2.5 py-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <ChevronDown
                    className={cn("w-3.5 h-3.5 transition-transform", isOpen && "rotate-180")}
                  />
                </button>
              </div>

              {isOpen && (
                <div className="ml-3 pl-3 border-l border-slate-200 dark:border-slate-700 space-y-2 py-1">
                  {mod.sections!.map((section) => (
                    <div key={section.sectionKey} className="space-y-0.5">
                      <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {t(`sections.${section.sectionKey}`)}
                      </div>
                      {section.items.map((item) => {
                        const childActive = isChildActive(pathname, mod, item);
                        return (
                          <Link
                            key={item.navKey}
                            href={item.href}
                            className={cn(
                              "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors",
                              childActive
                                ? `${themeConfig.bgSoft} ${themeConfig.textAccent}`
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                            )}
                          >
                            <span className="truncate">{t(`nav.${item.navKey}`)}</span>
                            {item.badge && (
                              <BadgePill badge={item.badge} active={childActive} themeConfig={themeConfig} />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div
        className={cn(
          "p-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40",
          isSidebarCollapsed ? "flex justify-center" : ""
        )}
      >
        {isSidebarCollapsed ? (
          <div
            title={t("activeTenant")}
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
              title={t("collapse")}
              aria-label={t("collapse")}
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
