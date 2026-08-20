"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  GitBranch,
  ExternalLink,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useDepartmentTreeQuery, useHeadcountQuery } from "@/hooks/useOrgStructure";
import { fetchProductionLines, ProductionLineDTO } from "@/lib/api/lines";
import { DepartmentTreeNodeDTO, HeadcountRowDTO } from "@/lib/api/types";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";

// ---------------------------------------------------------------------------
// Internal tree-node type after client-side merge
// ---------------------------------------------------------------------------
interface TreeNode {
  id: string;
  label: string;
  type: "dept" | "line";
  children?: TreeNode[];
}

// ---------------------------------------------------------------------------
// Convert DepartmentTreeNodeDTO + lines into a merged TreeNode tree
// ---------------------------------------------------------------------------
function buildMergedTree(
  depts: DepartmentTreeNodeDTO[],
  lines: ProductionLineDTO[]
): TreeNode[] {
  function convertDept(dept: DepartmentTreeNodeDTO): TreeNode {
    const deptLines = lines
      .filter((l) => l.department_id === dept.id && l.is_active)
      .map(
        (l): TreeNode => ({
          id: l.id,
          label: `${l.name} (${l.code})`,
          type: "line",
        })
      );

    const subDepts = (dept.children ?? []).map(convertDept);

    return {
      id: dept.id,
      label: `${dept.name} (${dept.code})`,
      type: "dept",
      children: [...subDepts, ...deptLines],
    };
  }

  return depts.map(convertDept);
}

// ---------------------------------------------------------------------------
// Flatten GET /org/headcount into a single {nodeId: actualHeadcount} lookup — its rows only cover
// departments that have at least one line/employee, so nodes with no entry here render as 0.
// ---------------------------------------------------------------------------
function buildHeadcountMap(rows: HeadcountRowDTO[] | undefined): Map<string, number> {
  const map = new Map<string, number>();
  if (!rows) return map;
  for (const row of rows) {
    map.set(row.department.id, row.actual_headcount);
    for (const line of row.lines) {
      map.set(line.line.id, line.actual_headcount);
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// Skeleton loader
// ---------------------------------------------------------------------------
function TreeSkeleton() {
  return (
    <div className="space-y-2 p-2 animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-1.5">
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-4/5" />
          <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-3/5 ml-4" />
          <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded w-3/5 ml-4" />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single tree node row
// ---------------------------------------------------------------------------
function TreeNodeRow({
  node,
  depth,
  isExpanded,
  isChecked,
  count,
  onToggleExpand,
  onToggleCheck,
  themeConfig,
}: {
  node: TreeNode;
  depth: number;
  isExpanded: boolean;
  isChecked: boolean;
  count: number;
  onToggleExpand: () => void;
  onToggleCheck: () => void;
  themeConfig: ReturnType<typeof useThemeConfig>["themeConfig"];
}) {
  const hasChildren = node.children && node.children.length > 0;
  const isDept = node.type === "dept";

  return (
    <div
      className={`flex items-center gap-1.5 py-1 px-1.5 rounded cursor-pointer text-xs transition-colors group
        ${isChecked
          ? `${themeConfig.bgSoft} border-l-2 ${themeConfig.borderAccent}`
          : "hover:bg-slate-100 dark:hover:bg-slate-800 border-l-2 border-transparent"
        }`}
      style={{ paddingLeft: `${depth * 12 + 6}px` }}
    >
      {/* Expand/collapse chevron for dept nodes */}
      {isDept && hasChildren ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand();
          }}
          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 flex-shrink-0"
        >
          {isExpanded ? (
            <ChevronDown className="w-3 h-3" />
          ) : (
            <ChevronRight className="w-3 h-3" />
          )}
        </button>
      ) : (
        <span className="w-3 flex-shrink-0" />
      )}

      {/* Checkbox */}
      <input
        type="checkbox"
        checked={isChecked}
        onChange={onToggleCheck}
        className={`rounded border-slate-300 dark:border-slate-600 flex-shrink-0 ${themeConfig.ringFocus}`}
        onClick={(e) => e.stopPropagation()}
      />

      {/* Icon */}
      {isDept ? (
        isExpanded ? (
          <FolderOpen className={`w-3.5 h-3.5 flex-shrink-0 ${themeConfig.textAccent}`} />
        ) : (
          <Folder className={`w-3.5 h-3.5 flex-shrink-0 ${themeConfig.textAccent}`} />
        )
      ) : (
        <GitBranch className="w-3 h-3 flex-shrink-0 text-slate-400 dark:text-slate-500" />
      )}

      {/* Label */}
      <span
        className={`truncate flex-1 ${
          isDept
            ? "font-semibold text-slate-700 dark:text-slate-200"
            : "font-normal text-slate-500 dark:text-slate-400"
        }`}
        onClick={onToggleCheck}
      >
        {node.label}
      </span>

      {/* Actual employee headcount (GET /org/headcount) */}
      <span
        className={`shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
          isChecked
            ? `${themeConfig.badgeBg} ${themeConfig.badgeText}`
            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
        }`}
        title={`${count} employee${count === 1 ? "" : "s"}`}
      >
        {count}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Recursive tree renderer
// ---------------------------------------------------------------------------
function TreeNodeList({
  nodes,
  depth,
  expandedIds,
  selectedDeptIds,
  selectedLineIds,
  headcountMap,
  onToggleExpand,
  onToggleDept,
  onToggleLine,
  themeConfig,
}: {
  nodes: TreeNode[];
  depth: number;
  expandedIds: Set<string>;
  selectedDeptIds: Set<string>;
  selectedLineIds: Set<string>;
  headcountMap: Map<string, number>;
  onToggleExpand: (id: string) => void;
  onToggleDept: (id: string) => void;
  onToggleLine: (id: string) => void;
  themeConfig: ReturnType<typeof useThemeConfig>["themeConfig"];
}) {
  return (
    <>
      {nodes.map((node) => {
        const isExpanded = expandedIds.has(node.id);
        const isChecked =
          node.type === "dept"
            ? selectedDeptIds.has(node.id)
            : selectedLineIds.has(node.id);
        const onCheck =
          node.type === "dept"
            ? () => onToggleDept(node.id)
            : () => onToggleLine(node.id);

        return (
          <React.Fragment key={node.id}>
            <TreeNodeRow
              node={node}
              depth={depth}
              isExpanded={isExpanded}
              isChecked={isChecked}
              count={headcountMap.get(node.id) ?? 0}
              onToggleExpand={() => onToggleExpand(node.id)}
              onToggleCheck={onCheck}
              themeConfig={themeConfig}
            />
            {node.type === "dept" && isExpanded && node.children && node.children.length > 0 && (
              <TreeNodeList
                nodes={node.children}
                depth={depth + 1}
                expandedIds={expandedIds}
                selectedDeptIds={selectedDeptIds}
                selectedLineIds={selectedLineIds}
                headcountMap={headcountMap}
                onToggleExpand={onToggleExpand}
                onToggleDept={onToggleDept}
                onToggleLine={onToggleLine}
                themeConfig={themeConfig}
              />
            )}
          </React.Fragment>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------------------
// Main exported component
// ---------------------------------------------------------------------------
export default function DepartmentLineTreeview() {
  const {
    selectedDeptIds,
    setSelectedDeptIds,
    toggleSelectedDeptId,
    selectedLineIds,
    setSelectedLineIds,
    toggleSelectedLineId,
  } = useWorkforceStore();

  const { themeConfig } = useThemeConfig();

  const { data: departmentTree, isLoading: deptsLoading } = useDepartmentTreeQuery();
  const linesQuery = useQuery({
    queryKey: ["org", "lines"],
    queryFn: () => fetchProductionLines(),
    staleTime: 5 * 60 * 1000,
  });
  const { data: headcountData } = useHeadcountQuery();

  // Merge departments + lines client-side
  const mergedTree = useMemo(() => {
    if (!departmentTree || !linesQuery.data) return [];
    return buildMergedTree(departmentTree, linesQuery.data);
  }, [departmentTree, linesQuery.data]);

  const headcountMap = useMemo(() => buildHeadcountMap(headcountData), [headcountData]);

  // Expand all top-level dept nodes by default — initializer runs before data loads
  // so we auto-expand once the first fetch completes (only if user hasn't made changes).
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set<string>());
  const [autoExpandDone, setAutoExpandDone] = useState(false);

  useEffect(() => {
    if (!autoExpandDone && departmentTree && departmentTree.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedIds(new Set(departmentTree.map((d) => d.id)));
      setAutoExpandDone(true);
    }
  }, [departmentTree, autoExpandDone]);

  const onToggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const hasSelection = selectedDeptIds.size > 0 || selectedLineIds.size > 0;
  const selectionCount = selectedDeptIds.size + selectedLineIds.size;

  const isLoading = deptsLoading || linesQuery.isLoading;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
      {/* Header */}
      <div className={`flex items-center justify-between px-3 py-2.5 border-b border-slate-100 dark:border-slate-800`}>
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
          Dept &amp; Lines
        </span>
        {hasSelection && (
          <button
            type="button"
            onClick={() => {
              setSelectedDeptIds(new Set());
              setSelectedLineIds(new Set());
            }}
            className="flex items-center gap-0.5 text-[10px] text-rose-500 hover:text-rose-600 transition-colors"
            title="Clear all selections"
          >
            <X className="w-2.5 h-2.5" />
            <span>Clear ({selectionCount})</span>
          </button>
        )}
      </div>

      {/* Tree Body */}
      <div className="max-h-[calc(100vh-280px)] overflow-y-auto overscroll-contain p-1">
        {isLoading ? (
          <TreeSkeleton />
        ) : mergedTree.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">No departments found</p>
        ) : (
          <TreeNodeList
            nodes={mergedTree}
            depth={0}
            expandedIds={expandedIds}
            selectedDeptIds={selectedDeptIds}
            selectedLineIds={selectedLineIds}
            headcountMap={headcountMap}
            onToggleExpand={onToggleExpand}
            onToggleDept={toggleSelectedDeptId}
            onToggleLine={toggleSelectedLineId}
            themeConfig={themeConfig}
          />
        )}
      </div>

      {/* Footer link to core-shared */}
      <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800">
        <a
          href="/core-shared"
          className="flex items-center gap-1 text-[10px] text-blue-500 hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
        >
          <ExternalLink className="w-2.5 h-2.5" />
          Manage Departments &amp; Lines
        </a>
      </div>
    </div>
  );
}
