"use client";

import React, { useState } from "react";
import { Employee } from "@/types/workforce";
import { ChevronRight, Calendar } from "lucide-react";
import { useEmployeePositionsQuery } from "@/hooks/useEmployeeSubResources";
import { useEmployeesQuery } from "@/hooks/useEmployees";
import { useEmployeeQuery } from "@/hooks/useEmployee";
import EmployeePhotoAvatar from "../EmployeePhotoAvatar";
import TransferModal from "../modals/TransferModal";
import EmployeePreviewModal from "../modals/EmployeePreviewModal";

export default function OrgChartTab({ employee }: { employee: Employee }) {
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);

  // 1. Transfer History Data — same position_history rows CompensationHistoryTab already fetches
  // (shared React Query cache key), just rendered with plant/dept/line/supervisor instead of
  // wage/grade.
  const { data: positionHistory } = useEmployeePositionsQuery(employee.id);
  const history = positionHistory ?? [];

  // 2. Lateral Peers Data (same line) — line_ids is a comma-separated string server-side, not an
  // array (EmployeeListQuery.line_ids).
  const { data: peerData } = useEmployeesQuery(
    { line_ids: employee.lineId, employee_status: "ACTIVE", page_size: 20 },
    { enabled: !!employee.lineId }
  );
  const peers = (peerData?.employees ?? []).filter((p) => p.id !== employee.id);

  // 3. Selected Peer Detail for Preview Modal
  const { data: selectedPeer } = useEmployeeQuery(selectedPeerId);

  return (
    <div className="space-y-8 text-xs text-slate-600 dark:text-slate-300">
      {/* Line & Department Hierarchy - Moved to Top */}
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Line & Department Hierarchy
          </h3>
          <button
            onClick={() => setIsTransferOpen(true)}
            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold transition-colors shadow-sm"
          >
            Transfer
          </button>
        </div>
        <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 font-mono">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {employee.plantName}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {employee.deptName}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              {employee.lineName}
            </span>
          </div>
        </div>
      </div>

      {/* Transfer History Section */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
          Transfer History
        </h3>
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 dark:bg-slate-900/30 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-slate-400 italic">
              No transfer history available
            </div>
          ) : (
            history.map((record, idx) => {
              const isCurrent = idx === 0;
              // history is ordered current-first (valid_to IS NULL first, then valid_from DESC —
              // see PositionList's comment), so the previous/older row is the next array index.
              // The oldest entry (idx === history.length - 1) has no earlier row — that's the
              // employee's original assignment, not a transfer, so it has no "old" to show.
              const prev = history[idx + 1];

              return (
                <div key={record.id} className="relative pl-6 space-y-2">
                  {/* Timeline Dot */}
                  <div className="absolute left-0 top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-white dark:border-slate-900 z-10" />
                  {/* Timeline Line */}
                  {idx < history.length - 1 && (
                    <div className="absolute left-[5px] top-3 w-[1px] h-full bg-slate-200 dark:bg-slate-800" />
                  )}

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center justify-between shadow-sm">
                    <div className="flex items-start gap-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-slate-400">
                          <Calendar className="w-3 h-3" />
                          <span className="font-medium">{record.effectiveDate}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                          {record.plantName} &gt; {record.deptName} &gt; {record.lineName}
                        </div>
                        {prev && (
                          <div className="text-[10px] text-slate-400 italic">
                            Prev: {prev.plantName} &gt; {prev.deptName} &gt; {prev.lineName}
                          </div>
                        )}
                      </div>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 h-fit">
                          CURRENT ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 uppercase block mb-1">Supervisor</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {record.reportsToName || "Unassigned"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Lateral Peers (Same Line) */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
          Lateral Peers (Same Line)
        </h3>
        <div className="flex flex-wrap gap-3">
          {peers.length === 0 ? (
            <div className="text-slate-400 italic text-[11px]">No peers found in this production line</div>
          ) : (
            peers.map((peer) => (
              <div
                key={peer.id}
                onClick={() => setSelectedPeerId(peer.id)}
                className="group relative cursor-pointer transition-transform hover:scale-110"
                title={`${peer.firstName} ${peer.lastName}`}
              >
                <EmployeePhotoAvatar employee={peer} canEdit={false} size="sm" />
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-slate-800 text-white text-[9px] px-1.5 py-0.5 rounded pointer-events-none z-10">
                  {peer.firstName} {peer.lastName}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Modals */}
      <TransferModal
        employee={employee}
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
      />
      <EmployeePreviewModal
        employee={selectedPeer ?? null}
        isOpen={!!selectedPeerId}
        onClose={() => setSelectedPeerId(null)}
      />
    </div>
  );
}
