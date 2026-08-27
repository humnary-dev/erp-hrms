import {
  AUDITABLE_FIELDS,
  FIELD_LABELS,
  type AuditableEmployeeField,
  type AuditTrailEntry,
  type AuditVerification,
  type Employee,
  type FieldChange,
} from "./types";

function normalizeValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

/**
 * Detect which auditable employee fields changed between two snapshots.
 * Used to auto-fill audit trail entries on edit.
 */
export function detectFieldChanges(
  before: Employee,
  after: Partial<Record<AuditableEmployeeField, string>> | Employee,
): FieldChange[] {
  const changes: FieldChange[] = [];

  for (const field of AUDITABLE_FIELDS) {
    const oldValue = normalizeValue(before[field]);
    const nextRaw =
      field in after
        ? (after as Record<string, unknown>)[field]
        : before[field];
    const newValue = normalizeValue(nextRaw);

    if (oldValue !== newValue) {
      changes.push({
        field,
        label: FIELD_LABELS[field],
        oldValue,
        newValue,
      });
    }
  }

  return changes;
}

/**
 * Auto-fill an audit trail payload from detected field changes.
 */
export function buildAuditTrailFromChanges(params: {
  employeeId: string;
  changes: FieldChange[];
  changedBy: string;
  changedAt?: string;
  note?: string;
  id?: string;
}): Omit<AuditTrailEntry, "verification"> & {
  verification?: AuditVerification;
} {
  const changedAt = params.changedAt ?? new Date().toISOString();

  return {
    id: params.id ?? `audit_${params.employeeId}_${changedAt}`,
    employeeId: params.employeeId,
    action: "update",
    changedBy: params.changedBy,
    changedAt,
    changes: params.changes.map((c) => ({ ...c })),
    autoFilled: true,
    note: params.note,
  };
}

/**
 * Verify that an audit trail entry matches a fresh field-change detection
 * between the pre-edit and post-edit employee snapshots.
 */
export function verifyAuditTrail(
  entry: Pick<AuditTrailEntry, "changes" | "autoFilled">,
  before: Employee,
  after: Employee,
  checkedAt = new Date().toISOString(),
): AuditVerification {
  const detected = detectFieldChanges(before, after);
  const stored = entry.changes;

  const detectedMap = new Map(
    detected.map((c) => [c.field, `${c.oldValue}→${c.newValue}`]),
  );
  const storedMap = new Map(
    stored.map((c) => [c.field, `${c.oldValue}→${c.newValue}`]),
  );

  let matched = 0;
  for (const [field, signature] of detectedMap) {
    if (storedMap.get(field) === signature) matched += 1;
  }

  const countsMatch =
    detected.length === stored.length && matched === detected.length;
  const status: AuditVerification["status"] = countsMatch
    ? "verified"
    : "mismatch";

  return {
    status,
    matchedFieldCount: matched,
    detectedFieldCount: detected.length,
    message: countsMatch
      ? `Verified: ${matched} field change(s) auto-filled from detection.`
      : `Mismatch: audit has ${stored.length} change(s), detection found ${detected.length}, matched ${matched}.`,
    checkedAt,
  };
}

export function applyEmployeeUpdates(
  employee: Employee,
  updates: Partial<Record<AuditableEmployeeField, string>>,
): Employee {
  const next: Employee = { ...employee, updatedAt: new Date().toISOString() };

  for (const field of AUDITABLE_FIELDS) {
    if (field in updates && updates[field] !== undefined) {
      const value = normalizeValue(updates[field]);
      switch (field) {
        case "employmentType":
          next.employmentType = value as Employee["employmentType"];
          break;
        case "status":
          next.status = value as Employee["status"];
          break;
        default:
          next[field] = value;
          break;
      }
    }
  }

  return next;
}
