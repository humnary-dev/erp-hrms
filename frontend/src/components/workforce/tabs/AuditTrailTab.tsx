"use client";

import React, { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { History, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { Employee, AuditLogRecord } from "@/types/workforce";
import { useEmployeeAuditLogQuery } from "@/hooks/useEmployeeSubResources";
import { formatLabel } from "@/lib/formatters";
import DateInput from "@/components/ui/DateInput";

const PII_FIELDS = new Set([
  "national_id",
  "mobile_primary",
  "mobile_secondary",
  "emergency_contact_mobile",
  "address_line1",
  "address_line2",
]);

const ACTION_KEYS = [
  "CREATE",
  "UPDATE",
  "TERMINATE",
  "REINSTATE",
  "ARCHIVE",
  "RESTORE",
  "BIOMETRIC_ENROLL",
  "DOC_UPLOAD",
  "DISCIPLINARY_RECORD_CREATE",
  "DISCIPLINARY_RECORD_UPDATE",
  "DISCIPLINARY_SCAN_UPLOAD",
  "EMP_CODE_REGENERATE",
  "PII_ERASURE",
  "BANK_ACCOUNT_UNMASK",
  "PII_ACCESS",
  "DOCUMENT_ACCESS",
  "DISCIPLINARY_ACCESS",
  "BIOMETRIC_CONSENT_UPLOAD",
  "DATA_EXPORT",
  "RETENTION_PURGE",
  "PHOTO_UPLOAD",
] as const;

type PeriodBucket = "ALL" | "this_month" | "last_month" | "last_15_days" | "custom";

const COL_COUNT = 6;

const selectClass =
  "w-full min-w-[160px] text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 focus:outline-none";

function yyyy(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function auditPeriodToRange(
  bucket: PeriodBucket,
  customFrom?: string,
  customTo?: string
): { fromDate?: string; toDate?: string } {
  const today = new Date();
  switch (bucket) {
    case "this_month":
      return {
        fromDate: yyyy(new Date(today.getFullYear(), today.getMonth(), 1)),
        toDate: yyyy(today),
      };
    case "last_month": {
      const from = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const to = new Date(today.getFullYear(), today.getMonth(), 0);
      return { fromDate: yyyy(from), toDate: yyyy(to) };
    }
    case "last_15_days": {
      const from = new Date(today);
      from.setDate(from.getDate() - 14);
      return { fromDate: yyyy(from), toDate: yyyy(today) };
    }
    case "custom":
      return {
        fromDate: customFrom || undefined,
        toDate: customTo || undefined,
      };
    default:
      return {};
  }
}

function formatChangeValue(value: string | undefined, isPiiField: boolean): string {
  if (!value) return "—";
  return isPiiField ? "[REDACTED]" : value;
}

function AuditChangeCell({
  log,
  isPiiField,
  t,
}: {
  log: AuditLogRecord;
  isPiiField: boolean;
  t: ReturnType<typeof useTranslations<"workforce.employeeDetail.auditTrail">>;
}) {
  if (!log.oldValue && !log.newValue) {
    return <span className="text-slate-400">—</span>;
  }

  const oldDisplay = formatChangeValue(log.oldValue, isPiiField);
  const newDisplay = formatChangeValue(log.newValue, isPiiField);
  const tooltip = isPiiField
    ? t("piiRedacted")
    : [log.oldValue ? `- ${log.oldValue}` : null, log.newValue ? `+ ${log.newValue}` : null]
        .filter(Boolean)
        .join("\n");

  return (
    <div className="flex items-start gap-1.5 min-w-0 max-w-[280px]">
      <div className="min-w-0 flex-1 space-y-0.5 font-mono text-[11px]" title={tooltip}>
        {log.oldValue && (
          <div className="text-rose-600 dark:text-rose-400 truncate">- {oldDisplay}</div>
        )}
        {log.newValue && (
          <div className="text-blue-600 dark:text-blue-400 truncate">+ {newDisplay}</div>
        )}
      </div>
      {isPiiField && (
        <span
          className="shrink-0 text-amber-600 dark:text-amber-400 flex items-center"
          title={t("piiRedacted")}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
        </span>
      )}
    </div>
  );
}

export default function AuditTrailTab({ employee }: { employee: Employee }) {
  const t = useTranslations("workforce.employeeDetail.auditTrail");
  const [periodFilter, setPeriodFilter] = useState<PeriodBucket>("this_month");
  const [customDateFrom, setCustomDateFrom] = useState("");
  const [customDateTo, setCustomDateTo] = useState("");
  const [actionFilter, setActionFilter] = useState("UPDATE");

  const range = useMemo(
    () => auditPeriodToRange(periodFilter, customDateFrom, customDateTo),
    [periodFilter, customDateFrom, customDateTo]
  );

  const filtersActive = periodFilter !== "ALL" || actionFilter !== "";

  const { data, isLoading, isError, error } = useEmployeeAuditLogQuery(employee.id, {
    action: actionFilter || undefined,
    fromDate: range.fromDate,
    toDate: range.toDate,
  });

  const actionLabels = Object.fromEntries(
    ACTION_KEYS.map((key) => [key, t(`actions.${key}`)])
  ) as Record<string, string>;

  const logs = data?.entries ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
          <History className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t("title")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("subtitle")}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            {t("filters.period")}
          </label>
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as PeriodBucket)}
            className={selectClass}
          >
            <option value="ALL">{t("filters.allPeriods")}</option>
            <option value="this_month">{t("filters.thisMonth")}</option>
            <option value="last_month">{t("filters.lastMonth")}</option>
            <option value="last_15_days">{t("filters.last15Days")}</option>
            <option value="custom">{t("filters.customRange")}</option>
          </select>
        </div>
        {periodFilter === "custom" && (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {t("filters.from")}
              </label>
              <DateInput
                value={customDateFrom}
                onChange={(e) => setCustomDateFrom(e.target.value)}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                {t("filters.to")}
              </label>
              <DateInput
                value={customDateTo}
                min={customDateFrom || undefined}
                onChange={(e) => setCustomDateTo(e.target.value)}
                className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        )}
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            {t("filters.action")}
          </label>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className={selectClass}
          >
            <option value="">{t("filters.allActions")}</option>
            {ACTION_KEYS.map((key) => (
              <option key={key} value={key}>
                {actionLabels[key]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/80 text-left text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px]">
              <th className="px-3 py-2.5 font-semibold">{t("columns.timestamp")}</th>
              <th className="px-3 py-2.5 font-semibold">{t("columns.action")}</th>
              <th className="px-3 py-2.5 font-semibold">{t("columns.field")}</th>
              <th className="px-3 py-2.5 font-semibold">{t("columns.change")}</th>
              <th className="px-3 py-2.5 font-semibold">{t("actor")}</th>
              <th className="px-3 py-2.5 font-semibold">{t("columns.ip")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={COL_COUNT} className="px-3 py-8 text-center text-slate-500">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t("loading")}
                  </span>
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={COL_COUNT} className="px-3 py-8 text-center text-rose-600 dark:text-rose-400">
                  {error instanceof Error ? error.message : t("loadFailed")}
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={COL_COUNT} className="px-3 py-8 text-center text-slate-500">
                  {filtersActive ? t("emptyFiltered") : t("empty")}
                </td>
              </tr>
            ) : (
              logs.map((log, index) => {
                const isLatest = index === 0;
                const isPiiField = Boolean(log.fieldName && PII_FIELDS.has(log.fieldName));
                const actionLabel = actionLabels[log.action] ?? formatLabel(log.action);

                return (
                  <tr
                    key={log.id}
                    className={`transition-colors ${
                      isLatest
                        ? "bg-blue-50/70 dark:bg-blue-950/25 hover:bg-blue-50 dark:hover:bg-blue-950/35"
                        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {isLatest && (
                        <span className="inline-flex items-center gap-1 mb-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25">
                          <Sparkles className="w-2.5 h-2.5" />
                          {t("latestChange")}
                        </span>
                      )}
                      <div>{log.timestamp}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20 whitespace-nowrap">
                        {actionLabel}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {log.fieldName ? formatLabel(log.fieldName) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <AuditChangeCell log={log} isPiiField={isPiiField} t={t} />
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 max-w-[160px] truncate" title={log.changedBy}>
                      {log.changedBy}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap" title={log.ipAddress}>
                      {log.ipAddress || "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
