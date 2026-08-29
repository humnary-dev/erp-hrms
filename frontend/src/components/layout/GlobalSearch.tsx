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
  FileText,
  Award,
  Boxes,
  Globe,
  GitCommit,
  BookOpen,
  CalendarClock,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { fetchEmployees } from "@/lib/api/employees";
import { usePlantsQuery, useDepartmentTreeQuery } from "@/hooks/useOrgStructure";
import { useEmploymentContractsQuery } from "@/hooks/useEmployeeSubResources";
import { useNationalitiesQuery } from "@/hooks/useEmployees";
import { fetchPositions, fetchGrades, fetchSkills } from "@/lib/api/masterData";
import { fetchProductionLines } from "@/lib/api/lines";
import { fetchTrainingSessions } from "@/lib/api/training";
import { useTrainingProgrammesQuery } from "@/hooks/useTraining";
import { formatLabel } from "@/lib/formatters";
import { DepartmentTreeNodeDTO } from "@/lib/api/types";

interface SearchResultItem {
  id: string;
  category: "Employee" | "Department" | "Plant" | "Master Data" | "Policy Setting" | "Training";
  title: string;
  subtitle: string;
  code?: string;
  matchBadge?: string;
  icon: React.ElementType;
  action: () => void;
}

function flattenTreeForSearch(nodes: DepartmentTreeNodeDTO[]): { id: string; name: string; code: string; plantName?: string }[] {
  return nodes.flatMap((node) => [
    { id: node.id, name: node.name, code: node.code, plantName: node.plant?.name },
    ...flattenTreeForSearch(node.children ?? []),
  ]);
}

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
  const { searchQuery, setSearchQuery, setPolicySettingsOpen } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();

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

  // Live Database Queries for Core-Shared Entities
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

  const { data: departmentTree } = useDepartmentTreeQuery();
  const { data: plants } = usePlantsQuery();
  const { data: contracts } = useEmploymentContractsQuery();
  const { data: nationalities } = useNationalitiesQuery();

  const { data: positions } = useQuery({
    queryKey: ["global-search-positions"],
    queryFn: fetchPositions,
    staleTime: 5 * 60 * 1000,
  });

  const { data: grades } = useQuery({
    queryKey: ["global-search-grades"],
    queryFn: fetchGrades,
    staleTime: 5 * 60 * 1000,
  });

  const { data: skills } = useQuery({
    queryKey: ["global-search-skills"],
    queryFn: fetchSkills,
    staleTime: 5 * 60 * 1000,
  });

  const { data: productionLines } = useQuery({
    queryKey: ["global-search-lines"],
    queryFn: () => fetchProductionLines(),
    staleTime: 5 * 60 * 1000,
  });

  const { data: trainingProgrammes } = useTrainingProgrammesQuery();

  const { data: trainingSessionResults } = useQuery({
    queryKey: ["global-search-training-sessions", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 1) return [];
      const result = await fetchTrainingSessions({
        search: debouncedQuery,
        page: 1,
        page_size: 12,
      });
      return result.items;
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

        // Detect what extra field matched the query to provide immediate visual feedback
        let matchBadge: string | undefined;
        if (emp.mobilePrimary && emp.mobilePrimary.toLowerCase().includes(q)) {
          matchBadge = `Tel: ${emp.mobilePrimary}`;
        } else if (emp.nssfNo && emp.nssfNo.toLowerCase().includes(q)) {
          matchBadge = `NSSF: ${emp.nssfNo}`;
        } else if (emp.badgeNo && emp.badgeNo.toLowerCase().includes(q) && emp.badgeNo !== emp.empCode) {
          matchBadge = `Badge: ${emp.badgeNo}`;
        } else if (emp.preferredName && emp.preferredName.toLowerCase().includes(q)) {
          matchBadge = `Alias: ${emp.preferredName}`;
        }

        // Build rich subtitle with position, dept, line, and contact info
        const extraInfo: string[] = [];
        if (emp.position?.name) extraInfo.push(emp.position.name);
        if (emp.deptName) extraInfo.push(emp.deptName);
        if (emp.lineName) extraInfo.push(emp.lineName);
        if (emp.mobilePrimary && !matchBadge?.startsWith("Tel:")) extraInfo.push(`📞 ${emp.mobilePrimary}`);

        list.push({
          id: `emp-${emp.id}`,
          category: "Employee",
          title: `${displayName} — ${emp.empCode}`,
          subtitle: extraInfo.join(" • ") || "General Staff",
          code: emp.empCode,
          matchBadge,
          icon: Users,
          action: () => {
            router.push(`/workforce/employees/${emp.id}`);
          },
        });
      });
    }

    // 2. Live Departments & Sub-Units from Database Tree
    if (departmentTree && departmentTree.length > 0) {
      const flatDepts = flattenTreeForSearch(departmentTree);
      flatDepts.forEach((dept) => {
        if (
          dept.name.toLowerCase().includes(q) ||
          dept.code.toLowerCase().includes(q)
        ) {
          list.push({
            id: `dept-${dept.id}`,
            category: "Department",
            title: `${dept.name} (${dept.code})`,
            subtitle: dept.plantName ? `Plant: ${dept.plantName}` : "Department & Sub-Unit",
            code: dept.code,
            icon: Building2,
            action: () => {
              router.push(`/core-shared?entity=departments&recordId=${dept.id}`);
            },
          });
        }
      });
    }

    // 3. Live Plants & Factory Sites
    if (plants && plants.length > 0) {
      plants.forEach((plant) => {
        if (
          plant.name.toLowerCase().includes(q) ||
          plant.code.toLowerCase().includes(q)
        ) {
          list.push({
            id: `plant-${plant.id}`,
            category: "Plant",
            title: plant.name,
            subtitle: `Code: ${plant.code} • Headcount: ${plant.headcount || 0}`,
            code: plant.code,
            icon: Factory,
            action: () => {
              router.push(`/core-shared/plants/${plant.id}`);
            },
          });
        }
      });
    }

    // 4. Live Production Lines & Bays
    if (productionLines && productionLines.length > 0) {
      productionLines.forEach((line) => {
        if (
          line.name.toLowerCase().includes(q) ||
          line.code.toLowerCase().includes(q) ||
          (line.section && line.section.toLowerCase().includes(q))
        ) {
          list.push({
            id: `line-${line.id}`,
            category: "Department",
            title: `${line.name} (${line.code})`,
            subtitle: line.section ? `Section: ${line.section}` : (line.department?.name ? `Dept: ${line.department.name}` : "Production Line & Bay"),
            code: line.code,
            icon: GitCommit,
            action: () => {
              router.push(`/core-shared?entity=lines&recordId=${line.id}`);
            },
          });
        }
      });
    }

    // 5. Live Employment Contracts
    if (contracts && contracts.length > 0) {
      contracts.forEach((c) => {
        if (
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q)
        ) {
          list.push({
            id: `contract-${c.id}`,
            category: "Master Data",
            title: `${c.name} (${c.code})`,
            subtitle: `Duration: ${c.default_duration_months ? `${c.default_duration_months}m` : "Indefinite"}${c.default_basic_wage_monthly ? ` • Wage: $${c.default_basic_wage_monthly}` : ""}`,
            code: c.code,
            icon: FileText,
            action: () => {
              router.push(`/core-shared?entity=contracts&recordId=${c.id}`);
            },
          });
        }
      });
    }

    // 6. Live Job Positions
    if (positions && positions.length > 0) {
      positions.forEach((pos) => {
        if (pos.name.toLowerCase().includes(q)) {
          list.push({
            id: `pos-${pos.id}`,
            category: "Master Data",
            title: pos.name,
            subtitle: "Job Position",
            icon: Briefcase,
            action: () => {
              router.push(`/core-shared?entity=positions&recordId=${pos.id}`);
            },
          });
        }
      });
    }

    // 7. Live Pay Grades
    if (grades && grades.length > 0) {
      grades.forEach((gr) => {
        if (gr.name.toLowerCase().includes(q)) {
          list.push({
            id: `grade-${gr.id}`,
            category: "Master Data",
            title: gr.name,
            subtitle: `Pay Grade${gr.point ? ` • ${gr.point} pts` : ""}${gr.default_basic_wage_monthly ? ` • Base: $${gr.default_basic_wage_monthly}` : ""}`,
            icon: Award,
            action: () => {
              router.push(`/core-shared?entity=grades&recordId=${gr.id}`);
            },
          });
        }
      });
    }

    // 8. Live Skills & Competencies
    if (skills && skills.length > 0) {
      skills.forEach((sk) => {
        if (sk.name.toLowerCase().includes(q)) {
          list.push({
            id: `skill-${sk.id}`,
            category: "Master Data",
            title: sk.name,
            subtitle: `Skill & Competency${sk.default_skill_bonus ? ` • Bonus: $${sk.default_skill_bonus}` : ""}`,
            icon: Boxes,
            action: () => {
              router.push(`/core-shared?entity=skills&recordId=${sk.id}`);
            },
          });
        }
      });
    }

    // 9. Live Nationalities
    if (nationalities && nationalities.length > 0) {
      nationalities.forEach((nat) => {
        if (
          nat.name.toLowerCase().includes(q) ||
          nat.iso_code.toLowerCase().includes(q)
        ) {
          list.push({
            id: `nat-${nat.id}`,
            category: "Master Data",
            title: `${nat.name} (${nat.iso_code})`,
            subtitle: nat.is_non_expat ? "Local Citizen (Non-Expat)" : "Expatriate",
            code: nat.iso_code,
            icon: Globe,
            action: () => {
              router.push(`/core-shared?entity=nationalities&recordId=${nat.id}`);
            },
          });
        }
      });
    }

    // 10. Training Programmes
    if (trainingProgrammes && trainingProgrammes.length > 0) {
      trainingProgrammes.forEach((prog) => {
        if (
          prog.name.toLowerCase().includes(q) ||
          (prog.category && prog.category.toLowerCase().includes(q))
        ) {
          list.push({
            id: `training-prog-${prog.id}`,
            category: "Training",
            title: prog.name,
            subtitle: prog.category ? `Programme • ${prog.category}` : "Training Programme",
            icon: BookOpen,
            action: () => {
              router.push(`/workforce/training?programmeId=${prog.id}`);
            },
          });
        }
      });
    }

    // 11. Training Sessions
    if (trainingSessionResults && trainingSessionResults.length > 0) {
      trainingSessionResults.forEach((session) => {
        const searchable = [
          session.programme?.name,
          session.location,
          session.trainer,
          session.description,
          session.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchable.includes(q)) return;

        list.push({
          id: `training-session-${session.id}`,
          category: "Training",
          title: session.programme?.name ?? "Training Session",
          subtitle: `${session.session_date} • ${formatLabel(session.status)} • ${session.participant_count} participant${session.participant_count === 1 ? "" : "s"}`,
          icon: CalendarClock,
          action: () => {
            router.push(`/workforce/training?sessionId=${session.id}`);
          },
        });
      });
    }

    // 12. Policy Settings Catalog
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

    return list.slice(0, 15); // Limit to top 15 matches
  }, [
    searchQuery,
    employeeResults,
    departmentTree,
    plants,
    productionLines,
    contracts,
    positions,
    grades,
    skills,
    nationalities,
    trainingProgrammes,
    trainingSessionResults,
    router,
    setPolicySettingsOpen,
  ]);

  const handleSelectResult = useCallback(
    (item: SearchResultItem) => {
      setSearchQuery("");
      setIsOpen(false);
      item.action();
    },
    [setSearchQuery]
  );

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
      case "Training":
        return "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30";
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
        placeholder="Search employee (code/name/phone/NSSF/badge), dept, plant, training, policy... (Press '/' or Cmd+K)"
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
                          {item.matchBadge && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30 shrink-0 font-medium">
                              {item.matchBadge}
                            </span>
                          )}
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
