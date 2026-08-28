"use client";

import React, { useState } from "react";
import {
  Shield,
  CheckCircle2,
  Lock,
  Eye,
  Search,
  Save,
  Check,
} from "lucide-react";
import {
  ALL_ROLES,
  PERMISSION_MODULES,
  PermissionModule,
  Role,
} from "@/lib/rbac";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { formatLabel } from "@/lib/formatters";
import OverflowTabBar from "@/components/ui/OverflowTabBar";

type AccessLevel = "FULL" | "READ" | "NONE";

type MatrixState = Record<Role, Record<PermissionModule, AccessLevel>>;

function initMatrix(): MatrixState {
  const state: Partial<MatrixState> = {};
  ALL_ROLES.forEach(({ value: role }) => {
    state[role] = {} as Record<PermissionModule, AccessLevel>;
    PERMISSION_MODULES.forEach((mod) => {
      if (role === "SYSTEM_ADMIN") {
        state[role]![mod.id] = "FULL";
      } else if (mod.defaultRoles.includes(role)) {
        state[role]![mod.id] = role.includes("MANAGER") || role.includes("ADMIN") ? "FULL" : "READ";
      } else {
        state[role]![mod.id] = "NONE";
      }
    });
  });
  return state as MatrixState;
}

export default function RolePermissionsMatrix() {
  const { themeConfig } = useThemeConfig();

  const [matrix, setMatrix] = useState<MatrixState>(initMatrix);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [savedSuccess, setSavedSuccess] = useState(false);

  const categories = ["ALL", "Core", "Workforce", "Payroll & Benefits", "Talent & Compliance"];

  const filteredModules = PERMISSION_MODULES.filter((mod) => {
    const matchesSearch =
      mod.label.toLowerCase().includes(search.toLowerCase()) ||
      mod.description.toLowerCase().includes(search.toLowerCase()) ||
      mod.id.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "ALL" || mod.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const togglePermission = (role: Role, modId: PermissionModule) => {
    if (role === "SYSTEM_ADMIN") return; // System Admin always full access
    setMatrix((prev) => {
      const current = prev[role][modId];
      const next: AccessLevel = current === "NONE" ? "READ" : current === "READ" ? "FULL" : "NONE";
      return {
        ...prev,
        [role]: {
          ...prev[role],
          [modId]: next,
        },
      };
    });
  };

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden shadow-xs">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              Role & Permission Module Control Matrix
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${themeConfig.badgeBg} ${themeConfig.badgeText} border ${themeConfig.badgeBorder}`}>
                15 Modules · 7 Roles
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure module-level access permissions (Full, Read-Only, No Access) for every user role.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedSuccess && (
            <span className="text-xs text-emerald-500 font-semibold flex items-center gap-1 animate-fade-in">
              <Check className="w-4 h-4" /> Permissions Saved!
            </span>
          )}
          <button
            onClick={handleSave}
            className={`px-3 py-1.5 rounded text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-opacity flex items-center gap-1.5 shadow-xs`}
          >
            <Save className="w-3.5 h-3.5" /> Save Permission Policy
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 flex items-center justify-between flex-wrap gap-2 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 15 permission modules..."
              className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <OverflowTabBar
            className="min-w-0 flex-1"
            gapClassName="gap-1"
            gapPx={4}
            items={categories}
            getKey={(cat) => cat}
            isItemActive={(cat) => selectedCategory === cat}
            renderItem={(cat) => (
              <button
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? `${themeConfig.bgSoft} ${themeConfig.textAccent} font-semibold border ${themeConfig.borderAccent}`
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                {cat}
              </button>
            )}
            renderOverflowItem={(cat, close) => (
              <button
                onClick={() => {
                  setSelectedCategory(cat);
                  close();
                }}
                className={`block w-full px-3 py-2 text-left text-[11px] font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? `${themeConfig.textAccent} bg-slate-50 dark:bg-slate-800/60 font-semibold`
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                }`}
              >
                {cat}
              </button>
            )}
          />
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 font-mono text-[10px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span> Full Access
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span> Read-Only
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700 inline-block"></span> No Access
          </span>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
            <tr>
              <th className="p-3 w-72 min-w-[280px]">Permission Module</th>
              {ALL_ROLES.map(({ value: role, label }) => (
                <th key={role} className="p-3 text-center min-w-[100px]">
                  <div className="font-bold text-slate-800 dark:text-slate-200">{label}</div>
                  <div className="text-[9px] text-slate-400 font-normal">{formatLabel(role)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 bg-white dark:bg-slate-900/40">
            {filteredModules.map((mod) => (
              <tr key={mod.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="p-3">
                  <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                    <span>{mod.label}</span>
                    <span className="text-[9px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {mod.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{mod.description}</p>
                </td>

                {ALL_ROLES.map(({ value: role }) => {
                  const access = matrix[role][mod.id];
                  const isSysAdmin = role === "SYSTEM_ADMIN";

                  return (
                    <td key={role} className="p-2 text-center align-middle">
                      <button
                        onClick={() => togglePermission(role, mod.id)}
                        disabled={isSysAdmin}
                        title={
                          isSysAdmin
                            ? "System Admin has locked FULL access"
                            : `Click to change permission level (Current: ${access})`
                        }
                        className={`w-full py-1.5 px-2 rounded border font-mono text-[10px] font-semibold transition-all flex items-center justify-center gap-1 ${
                          access === "FULL"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25"
                            : access === "READ"
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25"
                            : "bg-slate-100 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800"
                        } ${isSysAdmin ? "cursor-not-allowed opacity-90" : "cursor-pointer"}`}
                      >
                        {access === "FULL" ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>FULL</span>
                          </>
                        ) : access === "READ" ? (
                          <>
                            <Eye className="w-3 h-3 text-amber-500" />
                            <span>READ</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-slate-400" />
                            <span>NONE</span>
                          </>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
