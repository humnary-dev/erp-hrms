"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { detectFieldChanges } from "@/lib/detectFieldChanges";
import {
  AUDITABLE_FIELDS,
  FIELD_LABELS,
  type AuditableEmployeeField,
  type AuditTrailEntry,
  type Employee,
  type FieldChange,
} from "@/lib/types";

function employeeToDraft(
  employee: Employee,
): Record<AuditableEmployeeField, string> {
  return Object.fromEntries(
    AUDITABLE_FIELDS.map((field) => [field, String(employee[field] ?? "")]),
  ) as Record<AuditableEmployeeField, string>;
}

const SELECT_OPTIONS: Partial<
  Record<AuditableEmployeeField, { value: string; label: string }[]>
> = {
  employmentType: [
    { value: "full_time", label: "Full time" },
    { value: "part_time", label: "Part time" },
    { value: "contract", label: "Contract" },
  ],
  status: [
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
    { value: "on_leave", label: "On leave" },
  ],
};

type Props = {
  employee: Employee;
  initialAuditTrail: AuditTrailEntry[];
};

export function EditEmployeeForm({ employee, initialAuditTrail }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => employeeToDraft(employee));
  const [baseline, setBaseline] = useState(employee);
  const [auditTrail, setAuditTrail] = useState(initialAuditTrail);
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<AuditTrailEntry | null>(null);
  const [isPending, startTransition] = useTransition();

  const deferredDraft = useDeferredValue(draft);
  const liveChanges = useMemo(
    () => detectFieldChanges(baseline, deferredDraft),
    [baseline, deferredDraft],
  );

  function onFieldChange(field: AuditableEmployeeField, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setError(null);
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const response = await fetch(`/api/employees/${baseline.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: draft,
          changedBy: "hr.admin@humnary.dev",
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(payload?.error ?? "Failed to update employee");
        return;
      }

      const result = (await response.json()) as {
        employee: Employee;
        auditTrail: AuditTrailEntry;
        detectedChanges: FieldChange[];
      };

      setBaseline(result.employee);
      setDraft(employeeToDraft(result.employee));
      setLastSaved(result.auditTrail);
      if (result.detectedChanges.length > 0) {
        setAuditTrail((prev) => [result.auditTrail, ...prev]);
      } else {
        setLastSaved(result.auditTrail);
      }
      router.refresh();
    });
  }

  return (
    <div className="edit-layout">
      <form className="edit-form" onSubmit={onSubmit} noValidate>
        <header className="form-header">
          <p className="eyebrow">Edit employee</p>
          <h1>
            {baseline.firstName} {baseline.lastName}
          </h1>
          <p className="lede">
            Change profile fields below. The audit trail auto-fills from
            detected field changes and is verified on save.
          </p>
        </header>

        <div className="field-grid">
          {AUDITABLE_FIELDS.map((field) => {
            const changed = liveChanges.some((c) => c.field === field);
            const options = SELECT_OPTIONS[field];

            return (
              <label
                key={field}
                className={`field ${changed ? "field-changed" : ""}`}
                data-field={field}
              >
                <span className="field-label">
                  {FIELD_LABELS[field]}
                  {changed ? <em>changed</em> : null}
                </span>
                {options ? (
                  <select
                    value={draft[field]}
                    onChange={(e) => onFieldChange(field, e.target.value)}
                    data-testid={`field-${field}`}
                  >
                    {options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field === "hireDate" ? "date" : field === "email" ? "email" : "text"}
                    value={draft[field]}
                    onChange={(e) => onFieldChange(field, e.target.value)}
                    data-testid={`field-${field}`}
                  />
                )}
              </label>
            );
          })}
        </div>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="form-actions">
          <button
            type="submit"
            className="btn-primary"
            disabled={isPending || liveChanges.length === 0}
            data-testid="save-employee"
          >
            {isPending ? "Saving…" : "Save & verify audit trail"}
          </button>
          <a className="btn-ghost" href="/employees">
            Back to directory
          </a>
        </div>
      </form>

      <aside className="audit-panel" aria-live="polite">
        <div className="audit-live">
          <p className="eyebrow">Live detection</p>
          <h2>Field changes</h2>
          {liveChanges.length === 0 ? (
            <p className="muted" data-testid="no-changes">
              No field changes detected yet.
            </p>
          ) : (
            <ul className="change-list" data-testid="live-changes">
              {liveChanges.map((change) => (
                <li key={change.field}>
                  <strong>{change.label}</strong>
                  <span className="from-to">
                    <span title={change.oldValue}>{change.oldValue || "—"}</span>
                    <span aria-hidden="true">→</span>
                    <span title={change.newValue}>{change.newValue || "—"}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="audit-verify">
          <p className="eyebrow">Audit trail</p>
          <h2>Auto-fill verification</h2>
          {lastSaved ? (
            <div
              className={`verify-card status-${lastSaved.verification.status}`}
              data-testid="last-verification"
            >
              <p className="verify-status">
                {lastSaved.verification.status === "verified"
                  ? "Verified"
                  : lastSaved.verification.status === "mismatch"
                    ? "Mismatch"
                    : "Pending"}
              </p>
              <p>{lastSaved.verification.message}</p>
              <p className="muted">
                Auto-filled: {lastSaved.autoFilled ? "yes" : "no"} ·{" "}
                {lastSaved.changes.length} change(s)
              </p>
            </div>
          ) : (
            <p className="muted">
              Save an edit to auto-fill and verify the audit trail entry.
            </p>
          )}

          <h3 className="history-title">History</h3>
          {auditTrail.length === 0 ? (
            <p className="muted">No audit entries yet.</p>
          ) : (
            <ul className="history-list" data-testid="audit-history">
              {auditTrail.map((entry) => (
                <li key={entry.id}>
                  <div className="history-meta">
                    <time dateTime={entry.changedAt}>
                      {new Date(entry.changedAt).toLocaleString()}
                    </time>
                    <span
                      className={`badge status-${entry.verification.status}`}
                    >
                      {entry.verification.status}
                    </span>
                  </div>
                  <p className="muted">
                    {entry.changedBy}
                    {entry.autoFilled ? " · auto-filled" : ""}
                  </p>
                  <ul className="mini-changes">
                    {entry.changes.map((c) => (
                      <li key={`${entry.id}-${c.field}`}>
                        {c.label}: {c.oldValue || "—"} → {c.newValue || "—"}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
