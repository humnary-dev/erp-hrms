"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Network,
  ChevronRight,
  ChevronDown,
  Building2,
  Factory,
  Layers,
  User,
  UserCheck,
  Search,
  X,
  Check,
  ArrowLeft,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Trash2,
  Edit2,
  MapPin,
  Clock,
  Users,
  ZoomIn,
  ZoomOut,
  Maximize2,
  LayoutGrid,
  ListTree,
} from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import {
  useOrgChartQuery,
  useAssignPlantSupervisorMutation,
  useAssignDepartmentSupervisorMutation,
  useAssignLineSupervisorMutation,
} from "@/hooks/useOrgStructure";
import {
  OrgChartPlantDTO,
  OrgChartDepartmentDTO,
  OrgChartLineDTO,
  OrgChartSupervisorDTO,
} from "@/lib/api/types";
import { apiFetch } from "@/lib/api/client";
import { useConfirm } from "@/hooks/useConfirmDialog";

interface EmployeeSearchResult {
  id: string;
  emp_code: string;
  first_name: string;
  last_name: string;
  job_title?: string;
  position_title?: string;
  department_name?: string;
  photo_url?: string;
}

interface AssignTarget {
  type: "plant" | "department" | "line";
  id: string;
  name: string;
  code: string;
  currentSupervisor?: OrgChartSupervisorDTO | null;
}

export default function OrgChartPage() {
  const router = useRouter();
  const { theme } = useWorkforceStore();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;
  const role = useUserRole();
  const canAssign = hasPermission(role, "org_chart:assign");

  const confirm = useConfirm();
  const { data: plants = [], isLoading, isFetching, refetch } = useOrgChartQuery();
  const assignPlantMutation = useAssignPlantSupervisorMutation();
  const assignDeptMutation = useAssignDepartmentSupervisorMutation();
  const assignLineMutation = useAssignLineSupervisorMutation();

  const [viewMode, setViewMode] = useState<"diagram" | "outline">("diagram");
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [search, setSearch] = useState("");
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set());
  const [toastMessage, setToastMessage] = useState("");

  // Assign Modal State
  const [assignModalTarget, setAssignModalTarget] = useState<AssignTarget | null>(null);
  const [empSearch, setEmpSearch] = useState("");
  const [empResults, setEmpResults] = useState<EmployeeSearchResult[]>([]);
  const [isSearchingEmp, setIsSearchingEmp] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<EmployeeSearchResult | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const toggleExpand = (nodeKey: string) => {
    setCollapsedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeKey)) {
        next.delete(nodeKey);
      } else {
        next.add(nodeKey);
      }
      return next;
    });
  };

  const expandAll = () => {
    setCollapsedNodes(new Set());
  };

  const collapseAll = () => {
    const all = new Set<string>();
    plants.forEach((p) => {
      all.add(`plant-${p.id}`);
      const addDepts = (depts: OrgChartDepartmentDTO[]) => {
        depts.forEach((d) => {
          all.add(`dept-${d.id}`);
          if (d.children && d.children.length > 0) {
            addDepts(d.children);
          }
        });
      };
      if (p.departments) addDepts(p.departments);
    });
    setCollapsedNodes(all);
  };

  const handleZoom = (delta: number) => {
    setZoomLevel((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      return Math.min(Math.max(next, 0.6), 1.4);
    });
  };

  // Search Employees for Candidate Picker
  const searchEmployees = useCallback(async (query: string) => {
    setIsSearchingEmp(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("search", query);
      params.set("limit", "25");
      const res = await apiFetch<{ data: Array<Record<string, unknown>> }>(`/employees?${params.toString()}`);
      if (res?.data) {
        const mapped: EmployeeSearchResult[] = res.data.map((e) => ({
          id: String(e.id || ""),
          emp_code: String(e.emp_code || ""),
          first_name: String(e.first_name || ""),
          last_name: String(e.last_name || ""),
          job_title: String(e.position_name || e.position_title || e.job_title || ""),
          department_name: String(e.department_name || ""),
          photo_url: e.photo_url ? String(e.photo_url) : undefined,
        }));
        setEmpResults(mapped);
      } else {
        setEmpResults([]);
      }
    } catch {
      setEmpResults([]);
    } finally {
      setIsSearchingEmp(false);
    }
  }, []);

  useEffect(() => {
    if (!assignModalTarget) return;
    const timeout = setTimeout(() => {
      void searchEmployees(empSearch);
    }, 250);
    return () => clearTimeout(timeout);
  }, [empSearch, assignModalTarget, searchEmployees]);

  const handleOpenAssign = (target: AssignTarget) => {
    if (!canAssign) return;
    setAssignModalTarget(target);
    setEmpSearch("");
    setSelectedEmp(
      target.currentSupervisor
        ? {
            id: target.currentSupervisor.id,
            emp_code: target.currentSupervisor.emp_code,
            first_name: target.currentSupervisor.first_name,
            last_name: target.currentSupervisor.last_name,
            job_title: target.currentSupervisor.job_title,
          }
        : null
    );
    void searchEmployees("");
  };

  const handleSaveSupervisor = async () => {
    if (!assignModalTarget) return;

    const employeeId = selectedEmp ? selectedEmp.id : null;
    const unitName = assignModalTarget.name;

    try {
      if (assignModalTarget.type === "plant") {
        await assignPlantMutation.mutateAsync({ plantId: assignModalTarget.id, employeeId });
      } else if (assignModalTarget.type === "department") {
        await assignDeptMutation.mutateAsync({ departmentId: assignModalTarget.id, employeeId });
      } else if (assignModalTarget.type === "line") {
        await assignLineMutation.mutateAsync({ lineId: assignModalTarget.id, employeeId });
      }

      setAssignModalTarget(null);
      if (selectedEmp) {
        triggerToast(`Assigned ${selectedEmp.first_name} ${selectedEmp.last_name} as supervisor of "${unitName}".`);
      } else {
        triggerToast(`Cleared supervisor for "${unitName}".`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Assignment failed";
      triggerToast(`Failed to update supervisor: ${msg}`);
    }
  };

  const handleClearSupervisor = async (target: AssignTarget) => {
    if (!canAssign) return;
    const ok = await confirm({
      title: `Clear Supervisor: ${target.name}`,
      message: `Remove the supervisor assignment from "${target.name}"?`,
      confirmLabel: "Clear Assignment",
      danger: true,
    });
    if (!ok) return;

    try {
      if (target.type === "plant") {
        await assignPlantMutation.mutateAsync({ plantId: target.id, employeeId: null });
      } else if (target.type === "department") {
        await assignDeptMutation.mutateAsync({ departmentId: target.id, employeeId: null });
      } else if (target.type === "line") {
        await assignLineMutation.mutateAsync({ lineId: target.id, employeeId: null });
      }
      triggerToast(`Supervisor assignment cleared for "${target.name}".`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to clear";
      triggerToast(`Failed to clear supervisor: ${msg}`);
    }
  };

  // Filtered Tree View
  const filteredPlants = useMemo(() => {
    if (!search.trim()) return plants;
    const term = search.toLowerCase();

    const matchesSupervisor = (s?: OrgChartSupervisorDTO | null) =>
      s &&
      (`${s.first_name} ${s.last_name}`.toLowerCase().includes(term) ||
        s.emp_code.toLowerCase().includes(term) ||
        (s.job_title && s.job_title.toLowerCase().includes(term)));

    const filterLines = (lines?: OrgChartLineDTO[]) =>
      (lines || []).filter(
        (l) =>
          l.name.toLowerCase().includes(term) ||
          l.code.toLowerCase().includes(term) ||
          (l.section && l.section.toLowerCase().includes(term)) ||
          matchesSupervisor(l.supervisor)
      );

    const filterDept = (dept: OrgChartDepartmentDTO): OrgChartDepartmentDTO | null => {
      const selfMatch =
        dept.name.toLowerCase().includes(term) ||
        dept.code.toLowerCase().includes(term) ||
        matchesSupervisor(dept.supervisor);

      const matchingLines = filterLines(dept.lines);
      const matchingChildren = (dept.children || [])
        .map(filterDept)
        .filter((d): d is OrgChartDepartmentDTO => d !== null);

      if (selfMatch || matchingLines.length > 0 || matchingChildren.length > 0) {
        return {
          ...dept,
          lines: dept.lines,
          children: matchingChildren.length > 0 ? matchingChildren : dept.children,
        };
      }
      return null;
    };

    return plants
      .map((plant) => {
        const plantMatch =
          plant.name.toLowerCase().includes(term) ||
          plant.code.toLowerCase().includes(term) ||
          matchesSupervisor(plant.supervisor);

        const matchingDepts = (plant.departments || [])
          .map(filterDept)
          .filter((d): d is OrgChartDepartmentDTO => d !== null);

        if (plantMatch || matchingDepts.length > 0) {
          return {
            ...plant,
            departments: matchingDepts.length > 0 ? matchingDepts : plant.departments,
          };
        }
        return null;
      })
      .filter((p): p is OrgChartPlantDTO => p !== null);
  }, [plants, search]);

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950/60 p-4 sm:p-6 lg:p-8 space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-700/50 flex items-center gap-2.5 text-xs font-medium">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Header & Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push("/core-shared")}
              className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors flex items-center gap-1 text-xs font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Master Hub</span>
            </button>
            <span className="text-slate-400">/</span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Org Chart Diagram</span>
          </div>

          <div className="flex items-center gap-2.5">
            <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} border ${themeConfig.badgeBorder} shadow-xs`}>
              <Network className={`w-5 h-5 ${themeConfig.textAccent}`} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                Organization Chart Diagram & Hierarchy
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Interactive flowchart diagram of Plants, Departments, and Production Lines with designated supervisors.
              </p>
            </div>
          </div>
        </div>

        {/* View Mode & Canvas Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* View Switcher */}
          <div className="flex items-center p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/60 dark:border-slate-700">
            <button
              onClick={() => setViewMode("diagram")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                viewMode === "diagram"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Visual Diagram</span>
            </button>
            <button
              onClick={() => setViewMode("outline")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                viewMode === "outline"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>Outline Tree</span>
            </button>
          </div>

          {/* Zoom controls for diagram */}
          {viewMode === "diagram" && (
            <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-900 shadow-2xs">
              <button
                onClick={() => handleZoom(-0.1)}
                title="Zoom out"
                disabled={zoomLevel <= 0.6}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-400 select-none">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                onClick={() => handleZoom(0.1)}
                title="Zoom in"
                disabled={zoomLevel >= 1.4}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoomLevel(1)}
                title="Reset zoom"
                className="p-1.5 border-l border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Refresh & Expand/Collapse */}
          <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-900 shadow-2xs">
            <button
              onClick={expandAll}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-r border-slate-200 dark:border-slate-800 transition-colors"
            >
              Expand All
            </button>
            <button
              onClick={collapseAll}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Collapse All
            </button>
          </div>

          <button
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh chart"
            className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors shadow-2xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin text-blue-500" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-xs flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search plant, department, line, or supervisor..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-md bg-emerald-500 shadow-2xs" />
            <span className="font-medium">Plant Root</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-md bg-blue-500 shadow-2xs" />
            <span className="font-medium">Department</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-md bg-indigo-500 shadow-2xs" />
            <span className="font-medium">Production Line</span>
          </div>
        </div>
      </div>

      {/* Main Diagram & Tree Content */}
      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-16 text-center text-slate-500 space-y-3">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-blue-500" />
          <p className="text-xs font-medium">Constructing Organization Chart Diagram...</p>
        </div>
      ) : filteredPlants.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-16 text-center text-slate-500 space-y-2">
          <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">No matching organization units found</h3>
          <p className="text-xs text-slate-400">Try adjusting your search criteria or resetting filters.</p>
        </div>
      ) : viewMode === "diagram" ? (
        /* ========================================================================= */
        /* MODE 1: VISUAL FLOWCHART ORG CHART DIAGRAM CANVAS                        */
        /* ========================================================================= */
        <div className="relative border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 shadow-xs overflow-auto min-h-[640px] max-h-[calc(100vh-250px)]">
          {/* Blueprint / Dot Grid Background */}
          <div
            className="absolute inset-0 pointer-events-none opacity-40 dark:opacity-20 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px]"
          />

          <div
            className="relative p-8 sm:p-12 transition-transform duration-150 origin-top-left inline-block min-w-full space-y-16"
            style={{ transform: `scale(${zoomLevel})` }}
          >
            {filteredPlants.map((plant) => (
              <DiagramPlantBranch
                key={plant.id}
                plant={plant}
                searchTerm={search}
                collapsedNodes={collapsedNodes}
                toggleExpand={toggleExpand}
                canAssign={canAssign}
                onOpenAssign={handleOpenAssign}
                onClearSupervisor={handleClearSupervisor}
              />
            ))}
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2: OUTLINE LIST TREE VIEW                                           */
        /* ========================================================================= */
        <div className="space-y-4">
          {filteredPlants.map((plant) => {
            const isPlantExpanded = !collapsedNodes.has(`plant-${plant.id}`);
            const deptCount = plant.departments?.length || 0;

            return (
              <div
                key={plant.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs"
              >
                {/* Plant Header */}
                <div className="p-4 bg-slate-50/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggleExpand(`plant-${plant.id}`)}
                      className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 transition-colors"
                    >
                      {isPlantExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>

                    <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                      <Factory className="w-4 h-4" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs px-2 py-0.5 rounded font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          {plant.code}
                        </span>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{plant.name}</h2>
                        <span className="text-[11px] text-slate-400 font-mono">
                          ({deptCount} {deptCount === 1 ? "department" : "departments"})
                        </span>
                      </div>
                      {plant.address && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[480px]">{plant.address}</span>
                          {plant.timezone && (
                            <>
                              <span className="mx-1">•</span>
                              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{plant.timezone}</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Plant Supervisor Card */}
                  <div className="flex items-center gap-2 self-end md:self-auto">
                    <SupervisorBadge
                      supervisor={plant.supervisor}
                      unitType="Plant"
                      canAssign={canAssign}
                      onAssign={() =>
                        handleOpenAssign({
                          type: "plant",
                          id: plant.id,
                          name: plant.name,
                          code: plant.code,
                          currentSupervisor: plant.supervisor,
                        })
                      }
                      onClear={() =>
                        handleClearSupervisor({
                          type: "plant",
                          id: plant.id,
                          name: plant.name,
                          code: plant.code,
                          currentSupervisor: plant.supervisor,
                        })
                      }
                    />
                  </div>
                </div>

                {/* Plant Departments Tree */}
                {isPlantExpanded && (
                  <div className="p-4 space-y-3 bg-slate-50/20 dark:bg-slate-950/20">
                    {deptCount === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400 italic">
                        No departments registered under this plant.
                      </div>
                    ) : (
                      plant.departments.map((dept) => (
                        <DepartmentTreeNode
                          key={dept.id}
                          dept={dept}
                          collapsedNodes={collapsedNodes}
                          toggleExpand={toggleExpand}
                          canAssign={canAssign}
                          onOpenAssign={handleOpenAssign}
                          onClearSupervisor={handleClearSupervisor}
                        />
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Assign Supervisor Modal */}
      {assignModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-lg ${themeConfig.bgSoft} border ${themeConfig.badgeBorder}`}>
                  <UserCheck className={`w-4 h-4 ${themeConfig.textAccent}`} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Assign Unit Supervisor
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Designate leader for {assignModalTarget.type.toUpperCase()}:{" "}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {assignModalTarget.name} ({assignModalTarget.code})
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAssignModalTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Employee Search Box */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Search Employee by Name or Badge No:
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Type employee name or code..."
                  autoFocus
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {isSearchingEmp && (
                  <RefreshCw className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-blue-500 animate-spin" />
                )}
              </div>
            </div>

            {/* Selected Employee Preview */}
            {selectedEmp ? (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                    {selectedEmp.first_name[0]}
                    {selectedEmp.last_name[0]}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                      <span>
                        {selectedEmp.first_name} {selectedEmp.last_name}
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-semibold">
                        {selectedEmp.emp_code}
                      </span>
                    </div>
                    <div className="text-[11px] text-blue-700 dark:text-blue-300">
                      {selectedEmp.job_title || selectedEmp.position_title || "Worker"}
                      {selectedEmp.department_name ? ` • ${selectedEmp.department_name}` : ""}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedEmp(null)}
                  title="Remove selection"
                  className="p-1 rounded-lg hover:bg-blue-200/50 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                Select an employee from the candidate list below, or leave empty to clear supervisor.
              </div>
            )}

            {/* Candidate List */}
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-slate-800/60 border border-slate-100 dark:border-slate-800 rounded-xl p-1 bg-slate-50/50 dark:bg-slate-950/50">
              {empResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  {isSearchingEmp ? "Searching employees..." : "No candidates found."}
                </div>
              ) : (
                empResults.map((emp) => {
                  const isSelected = selectedEmp?.id === emp.id;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => setSelectedEmp(emp)}
                      className={`w-full p-2.5 rounded-lg text-left transition-colors flex items-center justify-between gap-2.5 ${
                        isSelected
                          ? "bg-blue-100/70 dark:bg-blue-900/50 text-blue-900 dark:text-blue-100"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-[10px] text-slate-700 dark:text-slate-200 shrink-0">
                          {emp.first_name[0]}
                          {emp.last_name[0]}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                            <span>
                              {emp.first_name} {emp.last_name}
                            </span>
                            <span className="font-mono text-[9px] px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {emp.emp_code}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {emp.job_title || emp.position_title || "Employee"}
                            {emp.department_name ? ` • ${emp.department_name}` : ""}
                          </div>
                        </div>
                      </div>

                      {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                    </button>
                  );
                })
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              {assignModalTarget.currentSupervisor ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEmp(null);
                    void handleSaveSupervisor();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Assignment</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalTarget(null)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveSupervisor}
                  className={`px-4 py-1.5 rounded-xl text-white text-xs font-semibold transition-all shadow-xs ${themeConfig.bgButton} ${themeConfig.bgButtonHover}`}
                >
                  Save Assignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================= */
/* DIAGRAM FLOWCHART COMPONENTS                                             */
/* ========================================================================= */

// Plant Root Branch in Diagram
function DiagramPlantBranch({
  plant,
  searchTerm,
  collapsedNodes,
  toggleExpand,
  canAssign,
  onOpenAssign,
  onClearSupervisor,
}: {
  plant: OrgChartPlantDTO;
  searchTerm: string;
  collapsedNodes: Set<string>;
  toggleExpand: (key: string) => void;
  canAssign: boolean;
  onOpenAssign: (target: AssignTarget) => void;
  onClearSupervisor: (target: AssignTarget) => void;
}) {
  const isExpanded = !collapsedNodes.has(`plant-${plant.id}`);
  const depts = plant.departments || [];
  const isSearchMatch =
    searchTerm &&
    (plant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plant.code.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="flex flex-col items-center select-none">
      {/* 1. Root Plant Card */}
      <div
        className={`relative z-10 w-80 rounded-2xl bg-white dark:bg-slate-900 border-2 transition-all shadow-md ${
          isSearchMatch
            ? "border-emerald-500 ring-4 ring-emerald-500/20"
            : "border-emerald-300 dark:border-emerald-700/80 hover:border-emerald-400 dark:hover:border-emerald-600"
        }`}
      >
        {/* Card Header */}
        <div className="p-3.5 bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent border-b border-emerald-200/60 dark:border-emerald-800/40 rounded-t-2xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-600 text-white shadow-xs">
              <Factory className="w-4 h-4" />
            </div>
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
              {plant.code}
            </span>
          </div>
          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            Plant Unit
          </span>
        </div>

        {/* Card Body */}
        <div className="p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-snug">
              {plant.name}
            </h2>
            {plant.address && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1 truncate">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{plant.address}</span>
              </p>
            )}
          </div>

          {/* Supervisor Segment */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Plant Manager / Supervisor
              </span>
              {plant.supervisor ? (
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0 shadow-2xs">
                    {plant.supervisor.first_name[0]}
                    {plant.supervisor.last_name[0]}
                  </div>
                  <div className="leading-tight">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {plant.supervisor.first_name} {plant.supervisor.last_name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 ml-1">
                      ({plant.supervisor.emp_code})
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-xs text-slate-400 italic mt-0.5">Unassigned</span>
              )}
            </div>

            {canAssign && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() =>
                    onOpenAssign({
                      type: "plant",
                      id: plant.id,
                      name: plant.name,
                      code: plant.code,
                      currentSupervisor: plant.supervisor,
                    })
                  }
                  title={plant.supervisor ? "Change Supervisor" : "Assign Supervisor"}
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                </button>
                {plant.supervisor && (
                  <button
                    onClick={() =>
                      onClearSupervisor({
                        type: "plant",
                        id: plant.id,
                        name: plant.name,
                        code: plant.code,
                        currentSupervisor: plant.supervisor,
                      })
                    }
                    title="Remove Supervisor"
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Card Expander Pin at Bottom */}
        {depts.length > 0 && (
          <button
            onClick={() => toggleExpand(`plant-${plant.id}`)}
            className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 shadow-xs hover:scale-105 transition-transform flex items-center gap-1"
          >
            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            <span>{depts.length} departments</span>
          </button>
        )}
      </div>

      {/* 2. Trunk Line from Plant to Departments */}
      {isExpanded && depts.length > 0 && (
        <div className="flex flex-col items-center w-full">
          {/* Vertical Stem down */}
          <div className="w-0.5 h-10 bg-slate-300 dark:bg-slate-700" />

          {/* Horizontal Distribution Branch */}
          <div className="relative flex justify-center pt-6 before:absolute before:top-0 before:left-1/2 before:-translate-x-1/2 before:w-[calc(100%-240px)] before:min-w-[120px] before:h-0.5 before:bg-slate-300 dark:before:bg-slate-700">
            <div className="flex gap-8 items-start">
              {depts.map((dept) => (
                <div key={dept.id} className="relative flex flex-col items-center">
                  {/* Vertical connector from top horizontal bar to department card */}
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-0.5 h-6 bg-slate-300 dark:bg-slate-700" />

                  <DiagramDepartmentBranch
                    dept={dept}
                    searchTerm={searchTerm}
                    collapsedNodes={collapsedNodes}
                    toggleExpand={toggleExpand}
                    canAssign={canAssign}
                    onOpenAssign={onOpenAssign}
                    onClearSupervisor={onClearSupervisor}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Department Branch in Diagram
function DiagramDepartmentBranch({
  dept,
  searchTerm,
  collapsedNodes,
  toggleExpand,
  canAssign,
  onOpenAssign,
  onClearSupervisor,
}: {
  dept: OrgChartDepartmentDTO;
  searchTerm: string;
  collapsedNodes: Set<string>;
  toggleExpand: (key: string) => void;
  canAssign: boolean;
  onOpenAssign: (target: AssignTarget) => void;
  onClearSupervisor: (target: AssignTarget) => void;
}) {
  const isExpanded = !collapsedNodes.has(`dept-${dept.id}`);
  const hasChildren = (dept.children && dept.children.length > 0) || (dept.lines && dept.lines.length > 0);
  const totalChildCount = (dept.children?.length || 0) + (dept.lines?.length || 0);

  const isSearchMatch =
    searchTerm &&
    (dept.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      dept.code.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="flex flex-col items-center">
      {/* Department Card */}
      <div
        className={`relative z-10 w-72 rounded-2xl bg-white dark:bg-slate-900 border transition-all shadow-sm ${
          isSearchMatch
            ? "border-blue-500 ring-4 ring-blue-500/20"
            : "border-blue-200 dark:border-blue-800/80 hover:border-blue-300 dark:hover:border-blue-700"
        }`}
      >
        {/* Card Header */}
        <div className="p-3 bg-gradient-to-r from-blue-500/10 via-blue-500/5 to-transparent border-b border-blue-100 dark:border-blue-800/40 rounded-t-2xl flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="p-1 rounded-md bg-blue-600 text-white shadow-2xs">
              <Building2 className="w-3.5 h-3.5" />
            </div>
            <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              {dept.code}
            </span>
          </div>

          {dept.authorized_headcount !== undefined && dept.authorized_headcount > 0 && (
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3 text-slate-400" />
              {dept.authorized_headcount} max
            </span>
          )}
        </div>

        {/* Card Body */}
        <div className="p-3.5 space-y-2.5">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-snug">
            {dept.name}
          </h3>

          {/* Supervisor Row */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                Dept Supervisor
              </span>
              {dept.supervisor ? (
                <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                  <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-[9px] shrink-0">
                    {dept.supervisor.first_name[0]}
                    {dept.supervisor.last_name[0]}
                  </div>
                  <div className="leading-tight truncate">
                    <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate block">
                      {dept.supervisor.first_name} {dept.supervisor.last_name}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">
                      {dept.supervisor.emp_code}
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400 italic">Unassigned</span>
              )}
            </div>

            {canAssign && (
              <div className="flex items-center gap-1 shrink-0 ml-2">
                <button
                  onClick={() =>
                    onOpenAssign({
                      type: "department",
                      id: dept.id,
                      name: dept.name,
                      code: dept.code,
                      currentSupervisor: dept.supervisor,
                    })
                  }
                  title={dept.supervisor ? "Change Supervisor" : "Assign Supervisor"}
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                >
                  <Edit2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                </button>
                {dept.supervisor && (
                  <button
                    onClick={() =>
                      onClearSupervisor({
                        type: "department",
                        id: dept.id,
                        name: dept.name,
                        code: dept.code,
                        currentSupervisor: dept.supervisor,
                      })
                    }
                    title="Remove Supervisor"
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    <Trash2 className="w-3 h-3 text-rose-500" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Expander Pill Button */}
        {hasChildren && (
          <button
            onClick={() => toggleExpand(`dept-${dept.id}`)}
            className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-20 px-2 py-0.2 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[9px] font-bold text-slate-600 dark:text-slate-300 shadow-2xs hover:scale-105 transition-transform flex items-center gap-0.5"
          >
            {isExpanded ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronRight className="w-2.5 h-2.5" />}
            <span>{totalChildCount} units</span>
          </button>
        )}
      </div>

      {/* Children Branches / Lines */}
      {isExpanded && hasChildren && (
        <div className="flex flex-col items-center w-full">
          {/* Vertical Stem down */}
          <div className="w-0.5 h-8 bg-slate-300 dark:bg-slate-700" />

          {/* Sub-departments & Production Lines Container */}
          <div className="space-y-4 w-full">
            {/* Sub-departments */}
            {dept.children && dept.children.length > 0 && (
              <div className="flex gap-4 justify-center">
                {dept.children.map((child) => (
                  <DiagramDepartmentBranch
                    key={child.id}
                    dept={child}
                    searchTerm={searchTerm}
                    collapsedNodes={collapsedNodes}
                    toggleExpand={toggleExpand}
                    canAssign={canAssign}
                    onOpenAssign={onOpenAssign}
                    onClearSupervisor={onClearSupervisor}
                  />
                ))}
              </div>
            )}

            {/* Production Lines Grid */}
            {dept.lines && dept.lines.length > 0 && (
              <div className="flex flex-col items-center space-y-2 pt-1">
                <div className="grid grid-cols-1 gap-2 w-72">
                  {dept.lines.map((line) => (
                    <DiagramLineCard
                      key={line.id}
                      line={line}
                      searchTerm={searchTerm}
                      canAssign={canAssign}
                      onOpenAssign={onOpenAssign}
                      onClearSupervisor={onClearSupervisor}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Production Line Leaf Card in Diagram
function DiagramLineCard({
  line,
  searchTerm,
  canAssign,
  onOpenAssign,
  onClearSupervisor,
}: {
  line: OrgChartLineDTO;
  searchTerm: string;
  canAssign: boolean;
  onOpenAssign: (target: AssignTarget) => void;
  onClearSupervisor: (target: AssignTarget) => void;
}) {
  const isSearchMatch =
    searchTerm &&
    (line.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      line.code.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div
      className={`p-2.5 rounded-xl border bg-white dark:bg-slate-900 transition-all shadow-2xs flex items-center justify-between gap-2 ${
        isSearchMatch
          ? "border-indigo-500 ring-2 ring-indigo-500/20"
          : "border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800"
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="p-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 shrink-0">
          <Layers className="w-3 h-3" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 truncate">
            <span className="font-mono text-[9px] px-1.5 py-0.2 rounded font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
              {line.code}
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              {line.name}
            </span>
          </div>
          {line.supervisor ? (
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 mt-0.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {line.supervisor.first_name} {line.supervisor.last_name}
              </span>
              <span className="font-mono text-[9px]">({line.supervisor.emp_code})</span>
            </div>
          ) : (
            <div className="text-[10px] text-slate-400 italic mt-0.5">Supervisor: Unassigned</div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {canAssign && (
          <>
            <button
              onClick={() =>
                onOpenAssign({
                  type: "line",
                  id: line.id,
                  name: line.name,
                  code: line.code,
                  currentSupervisor: line.supervisor,
                })
              }
              title={line.supervisor ? "Change Line Supervisor" : "Assign Line Supervisor"}
              className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              <Edit2 className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
            </button>
            {line.supervisor && (
              <button
                onClick={() =>
                  onClearSupervisor({
                    type: "line",
                    id: line.id,
                    name: line.name,
                    code: line.code,
                    currentSupervisor: line.supervisor,
                  })
                }
                title="Remove Line Supervisor"
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
              >
                <Trash2 className="w-3 h-3 text-rose-500" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ========================================================================= */
/* OUTLINE TREE VIEW COMPONENTS                                             */
/* ========================================================================= */

function SupervisorBadge({
  supervisor,
  unitType,
  canAssign,
  onAssign,
  onClear,
}: {
  supervisor?: OrgChartSupervisorDTO | null;
  unitType: "Plant" | "Department" | "Line";
  canAssign: boolean;
  onAssign: () => void;
  onClear: () => void;
}) {
  if (!supervisor) {
    return (
      <div className="flex items-center gap-1.5">
        <div className="px-2.5 py-1 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/50 dark:bg-slate-800/40 text-slate-400 text-[11px] flex items-center gap-1.5">
          <User className="w-3 h-3" />
          <span>Unassigned</span>
        </div>
        {canAssign && (
          <button
            onClick={onAssign}
            title={`Assign supervisor for this ${unitType}`}
            className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 transition-colors flex items-center gap-1"
          >
            <UserCheck className="w-3 h-3" />
            <span>Assign</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-2">
        <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-[9px] shrink-0">
          {supervisor.first_name[0]}
          {supervisor.last_name[0]}
        </div>
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-1 leading-tight">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {supervisor.first_name} {supervisor.last_name}
            </span>
            <span className="font-mono text-[9px] px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 font-semibold">
              {supervisor.emp_code}
            </span>
          </div>
          {supervisor.job_title && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate max-w-[140px]">
              {supervisor.job_title}
            </span>
          )}
        </div>
      </div>

      {canAssign && (
        <div className="flex items-center gap-1">
          <button
            onClick={onAssign}
            title="Change Supervisor"
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <Edit2 className="w-3 h-3 text-blue-500" />
          </button>
          <button
            onClick={onClear}
            title="Remove Supervisor Assignment"
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
          >
            <Trash2 className="w-3 h-3 text-rose-500" />
          </button>
        </div>
      )}
    </div>
  );
}

function DepartmentTreeNode({
  dept,
  collapsedNodes,
  toggleExpand,
  canAssign,
  onOpenAssign,
  onClearSupervisor,
}: {
  dept: OrgChartDepartmentDTO;
  collapsedNodes: Set<string>;
  toggleExpand: (key: string) => void;
  canAssign: boolean;
  onOpenAssign: (target: AssignTarget) => void;
  onClearSupervisor: (target: AssignTarget) => void;
}) {
  const isExpanded = !collapsedNodes.has(`dept-${dept.id}`);
  const hasChildren = (dept.children && dept.children.length > 0) || (dept.lines && dept.lines.length > 0);

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden shadow-2xs">
      {/* Department Row */}
      <div className="p-3 bg-white dark:bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {hasChildren ? (
            <button
              onClick={() => toggleExpand(`dept-${dept.id}`)}
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
            >
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <div className="w-5.5" />
          )}

          <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400">
            <Building2 className="w-3.5 h-3.5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {dept.code}
              </span>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">{dept.name}</h3>
              {dept.authorized_headcount !== undefined && dept.authorized_headcount > 0 && (
                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Users className="w-3 h-3 text-slate-400" />
                  {dept.authorized_headcount} max
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Supervisor Badge */}
        <SupervisorBadge
          supervisor={dept.supervisor}
          unitType="Department"
          canAssign={canAssign}
          onAssign={() =>
            onOpenAssign({
              type: "department",
              id: dept.id,
              name: dept.name,
              code: dept.code,
              currentSupervisor: dept.supervisor,
            })
          }
          onClear={() =>
            onClearSupervisor({
              type: "department",
              id: dept.id,
              name: dept.name,
              code: dept.code,
              currentSupervisor: dept.supervisor,
            })
          }
        />
      </div>

      {/* Sub-departments and Production Lines */}
      {isExpanded && hasChildren && (
        <div className="pl-6 pr-3 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-2 bg-slate-50/40 dark:bg-slate-950/40">
          {/* Sub-departments */}
          {dept.children &&
            dept.children.map((child) => (
              <DepartmentTreeNode
                key={child.id}
                dept={child}
                collapsedNodes={collapsedNodes}
                toggleExpand={toggleExpand}
                canAssign={canAssign}
                onOpenAssign={onOpenAssign}
                onClearSupervisor={onClearSupervisor}
              />
            ))}

          {/* Production Lines */}
          {dept.lines && dept.lines.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider pl-1">
                Production Lines ({dept.lines.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {dept.lines.map((line) => (
                  <div
                    key={line.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 shadow-2xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 shrink-0">
                        <Layers className="w-3 h-3" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="font-mono text-[9px] px-1.5 py-0.2 rounded font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                            {line.code}
                          </span>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {line.name}
                          </span>
                        </div>
                        {line.section && (
                          <div className="text-[10px] text-slate-400 truncate">
                            Section: {line.section}
                          </div>
                        )}
                      </div>
                    </div>

                    <SupervisorBadge
                      supervisor={line.supervisor}
                      unitType="Line"
                      canAssign={canAssign}
                      onAssign={() =>
                        onOpenAssign({
                          type: "line",
                          id: line.id,
                          name: line.name,
                          code: line.code,
                          currentSupervisor: line.supervisor,
                        })
                      }
                      onClear={() =>
                        onClearSupervisor({
                          type: "line",
                          id: line.id,
                          name: line.name,
                          code: line.code,
                          currentSupervisor: line.supervisor,
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
