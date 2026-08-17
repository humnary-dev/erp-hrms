"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Users,
  Building2,
  Factory,
  Shield,
  Briefcase,
  X,
  ArrowRight,
  Sparkles,
  Loader2,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";
import { fetchEmployees } from "@/lib/api/employees";

interface SearchResultItem {
  id: string;
  category: "Employee" | "Department" | "Plant" | "Master Data" | "Policy Setting";
  title: string;
  subtitle: string;
  code?: string;
  icon: React.ElementType;
  action: () => void;
}

// Fixed catalog definitions for Departments, Plants, Master Data & Policy Settings
const DEPARTMENTS_CATALOG = [
  { id: "dept-1", code: "SEW-01", name: "Garment Sewing Floor 1", costCenter: "CC-SEW-PPSEZ" },
  { id: "dept-2", code: "CUT-01", name: "Fabric Cutting & Spreading", costCenter: "CC-CUT-PPSEZ" },
  { id: "dept-3", code: "QA-01", name: "Quality Assurance & Inspection", costCenter: "CC-QC-PPSEZ" },
  { id: "dept-4", code: "LOG-01", name: "Raw Fabric & Accessories Warehouse", costCenter: "CC-LOG-PPSEZ" },
  { id: "dept-5", code: "HR-01", name: "HR, Payroll & Labor Compliance", costCenter: "CC-ADM-PPSEZ" },
  { id: "dept-6", code: "PAK-01", name: "Ironing, Packing & Export", costCenter: "CC-PAK-PPSEZ" },
];

const PLANTS_CATALOG = [
  { id: "1", code: "PU1", name: "Plant 1 — PPSEZ Garment Assembly", location: "Phnom Penh SEZ, National Road 4" },
  { id: "2", code: "PU2", name: "Plant 2 — Bavet Textile & Knitting Hub", location: "Manhattan SEZ, Svay Rieng" },
  { id: "3", code: "PU3", name: "Plant 3 — Sihanoukville Logistics & Export Site", location: "Sihanoukville Port Zone" },
];

const MASTER_DATA_CATALOG = [
  { id: "pos-1", name: "Senior Sewing Line Technician", otherName: "អ្នកបច្ចេកទេសខ្សែសង្វាក់ដេរ", type: "Job Position" },
  { id: "pos-2", name: "Fabric Laser Cutting Specialist", otherName: "អ្នកជំនាញកាត់ឡាស៊ែរសំពត់", type: "Job Position" },
  { id: "pos-3", name: "Garment Quality Inspector", otherName: "អ្នកត្រួតពិនិត្យគុណភាពសម្លៀកបំពាក់", type: "Job Position" },
  { id: "sk-1", name: "Automated Laser Cutting", otherName: "ការកាត់ឡាស៊ែរស្វ័យប្រវត្តិ", type: "Skill" },
  { id: "sk-2", name: "Heavy Sewing Machine Operation", otherName: "ការប្រតិបត្តិការម៉ាស៊ីនដេរធ្ងន់", type: "Skill" },
  { id: "gr-1", name: "L1 — Entry Apprentice", otherName: "កម្រិត L1", type: "Grade" },
  { id: "gr-2", name: "L2 — Junior Operator", otherName: "កម្រិត L2", type: "Grade" },
  { id: "gr-5", name: "L5 — Master Specialist", otherName: "កម្រិត L5", type: "Grade" },
];

const POLICY_SETTINGS_CATALOG = [
  { id: "pol-meal", name: "Meal Allowance Payment Setting", section: "meal_allowance", group: "payment" as const, desc: "Separate payment toggle & OT meal inclusion" },
  { id: "pol-lunch", name: "Lunch Allowance Payment Setting", section: "lunch_allowance", group: "payment" as const, desc: "Eligibility basis & minimum normal hours rules" },
  { id: "pol-exceed-ot", name: "Exceed Overtime Payment Setting", section: "exceed_overtime", group: "payment" as const, desc: "OT meal allowance rate per hour (Riel)" },
  { id: "pol-maternity", name: "Maternity Leave Payment Setting", section: "maternity_leave", group: "payment" as const, desc: "Statutory 120% / 50% payout percentage & active toggle" },
  { id: "pol-severance", name: "Contract Severance Payment Setting", section: "contract_severance", group: "payment" as const, desc: "Gated separated meal, lunch, leave & maternity toggles" },
  { id: "pol-seniority-pay", name: "Seniority Payment Setting", section: "seniority_payment", group: "payment" as const, desc: "Bi-annual June/December statutory seniority payout" },
  { id: "pol-al-pay", name: "Annual Leave Payment Setting", section: "annual_leave_payment", group: "payroll" as const, desc: "Annual unused leave encashment policy & rate" },
  { id: "pol-sen-bonus", name: "Seniority Bonus Tiers", section: "seniority_bonus", group: "payroll" as const, desc: "Service duration bonus tiers & monthly rates" },
  { id: "pol-tax", name: "Salary Tax Brackets", section: "salary_tax", group: "payroll" as const, desc: "Cambodia Progressive Salary Tax brackets & deductions" },
];

export default function GlobalSearch() {
  const router = useRouter();
  const { searchQuery, setSearchQuery, theme, setDeptFilter, setPolicySettingsOpen } = useWorkforceStore();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;

  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [debouncedQuery, setDebouncedQuery] = useState(searchQuery);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounce search query by 250ms for live API fetching
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Live Database Employee Search Query
  const { data: employeeResults, isFetching: isSearchingEmployees } = useQuery({
    queryKey: ["global-search-employees", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 1) return [];
      const res = await fetchEmployees({ search: debouncedQuery, page_size: 8 });
      return res.employees;
    },
    enabled: debouncedQuery.length >= 1,
    staleTime: 10 * 1000,
  });

  // Keyboard shortcut listener for Cmd+K, Ctrl+K or "/"
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const list: SearchResultItem[] = [];

    // 1. Live Employees from Database API
    if (employeeResults && employeeResults.length > 0) {
      employeeResults.forEach((emp) => {
        const engName = `${emp.firstNameEn || ""} ${emp.lastNameEn || ""}`.trim();
        const nativeName = `${emp.lastName || ""} ${emp.firstName || ""}`.trim();
        const fullName = engName || nativeName || emp.empCode;
        const displayName = nativeName && nativeName !== engName && engName ? `${engName} (${nativeName})` : fullName;

        list.push({
          id: `emp-${emp.id}`,
          category: "Employee",
          title: `${displayName} — ${emp.empCode}`,
          subtitle: `${emp.position?.name || "General Staff"} • ${emp.deptName || "No Dept"} • ${emp.lineName || "Main Line"}`,
          code: emp.empCode,
          icon: Users,
          action: () => {
            router.push(`/workforce/employees/${emp.id}`);
          },
        });
      });
    }

    // 2. Departments & Cost Centers
    DEPARTMENTS_CATALOG.forEach((dept) => {
      if (
        dept.name.toLowerCase().includes(q) ||
        dept.code.toLowerCase().includes(q) ||
        dept.costCenter.toLowerCase().includes(q)
      ) {
        list.push({
          id: `dept-${dept.id}`,
          category: "Department",
          title: `${dept.name} (${dept.code})`,
          subtitle: `Cost Center: ${dept.costCenter}`,
          code: dept.code,
          icon: Building2,
          action: () => {
            setDeptFilter(dept.name);
            setSearchQuery("");
            router.push("/workforce");
          },
        });
      }
    });

    // 3. Plants & Factory Sites
    PLANTS_CATALOG.forEach((plant) => {
      if (
        plant.name.toLowerCase().includes(q) ||
        plant.code.toLowerCase().includes(q) ||
        plant.location.toLowerCase().includes(q)
      ) {
        list.push({
          id: `plant-${plant.id}`,
          category: "Plant",
          title: `${plant.name}`,
          subtitle: `Code: ${plant.code} • ${plant.location}`,
          code: plant.code,
          icon: Factory,
          action: () => {
            router.push(`/core-shared/plants/${plant.id}`);
          },
        });
      }
    });

    // 4. Master Data Catalog
    MASTER_DATA_CATALOG.forEach((md) => {
      if (
        md.name.toLowerCase().includes(q) ||
        (md.otherName && md.otherName.toLowerCase().includes(q)) ||
        md.type.toLowerCase().includes(q)
      ) {
        list.push({
          id: `md-${md.id}`,
          category: "Master Data",
          title: md.name,
          subtitle: `${md.type} ${md.otherName ? `• ${md.otherName}` : ""}`,
          icon: Briefcase,
          action: () => {
            router.push("/core-shared");
          },
        });
      }
    });

    // 5. Policy Settings
    POLICY_SETTINGS_CATALOG.forEach((pol) => {
      if (
        pol.name.toLowerCase().includes(q) ||
        pol.desc.toLowerCase().includes(q) ||
        pol.group.toLowerCase().includes(q) ||
        pol.section.toLowerCase().includes(q)
      ) {
        list.push({
          id: `pol-${pol.id}`,
          category: "Policy Setting",
          title: pol.name,
          subtitle: `${pol.desc} (${pol.group.toUpperCase()})`,
          icon: Shield,
          action: () => {
            setPolicySettingsOpen(true, pol.section, pol.group);
          },
        });
      }
    });

    return list.slice(0, 12); // Limit to top 12 matches
  }, [searchQuery, employeeResults, router, setDeptFilter, setSearchQuery, setPolicySettingsOpen]);

  const handleSelectResult = useCallback((item: SearchResultItem) => {
    item.action();
    setIsOpen(false);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (results[selectedIndex]) {
        handleSelectResult(results[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const getCategoryBadgeClass = (category: SearchResultItem["category"]) => {
    switch (category) {
      case "Employee":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30";
      case "Department":
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
      case "Plant":
        return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30";
      case "Master Data":
        return "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30";
      case "Policy Setting":
        return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30";
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
      <input
        ref={inputRef}
        type="text"
        value={searchQuery}
        onFocus={() => setIsOpen(true)}
        onChange={(e) => {
          setSearchQuery(e.target.value);
          setSelectedIndex(0);
          setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Search employee (code/name), dept, plant, policy... (Press '/' or Cmd+K)"
        className={`w-full bg-slate-100 dark:bg-slate-950/70 border border-slate-300 dark:border-slate-800 rounded-md pl-9 pr-12 py-1.5 text-xs text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none ${themeConfig.ringFocus} transition-all font-sans`}
      />

      {isSearchingEmployees ? (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
        </div>
      ) : searchQuery ? (
        <button
          onClick={() => {
            setSearchQuery("");
            setIsOpen(false);
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : (
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
          <kbd className="text-[10px] font-mono bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700">Cmd+K</kbd>
        </div>
      )}

      {/* Floating Results Dropdown Overlay */}
      {isOpen && searchQuery.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50 max-h-[70vh] flex flex-col">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex items-center justify-between text-[11px] text-slate-500 font-mono">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Search Results ({results.length})
            </span>
            <span>Use ↑↓ to navigate, Enter to route</span>
          </div>

          <div className="overflow-y-auto p-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
            {results.length > 0 ? (
              results.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectResult(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`p-2.5 rounded-lg cursor-pointer flex items-center justify-between transition-colors ${
                      isSelected
                        ? "bg-blue-50 dark:bg-slate-800/80 text-blue-900 dark:text-blue-100"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="overflow-hidden">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs truncate">{item.title}</span>
                          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border uppercase shrink-0 ${getCategoryBadgeClass(item.category)}`}>
                            {item.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-sans">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-slate-400 shrink-0 pl-2">
                      <ArrowRight className={`w-3.5 h-3.5 transition-transform ${isSelected ? "translate-x-0.5 text-blue-500" : "opacity-0 group-hover:opacity-100"}`} />
                    </div>
                  </div>
                );
              })
            ) : isSearchingEmployees ? (
              <div className="p-6 flex items-center justify-center gap-2 text-xs text-slate-500 font-mono">
                <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                <span>Searching employees database…</span>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 font-mono">
                No matching results found for &quot;<span className="text-slate-800 dark:text-slate-200 font-semibold">{searchQuery}</span>&quot;
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
