export type EmployeeStatus = "active" | "inactive" | "on_leave";

export interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: string;
  jobTitle: string;
  employmentType: "full_time" | "part_time" | "contract";
  status: EmployeeStatus;
  managerName: string;
  workLocation: string;
  hireDate: string;
  updatedAt: string;
}

/** Editable employee fields tracked for audit trail. */
export type AuditableEmployeeField = Exclude<
  keyof Employee,
  "id" | "updatedAt"
>;

export const AUDITABLE_FIELDS: AuditableEmployeeField[] = [
  "employeeCode",
  "firstName",
  "lastName",
  "email",
  "phone",
  "department",
  "jobTitle",
  "employmentType",
  "status",
  "managerName",
  "workLocation",
  "hireDate",
];

export const FIELD_LABELS: Record<AuditableEmployeeField, string> = {
  employeeCode: "Employee code",
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  phone: "Phone",
  department: "Department",
  jobTitle: "Job title",
  employmentType: "Employment type",
  status: "Status",
  managerName: "Manager",
  workLocation: "Work location",
  hireDate: "Hire date",
};

export interface FieldChange {
  field: AuditableEmployeeField;
  label: string;
  oldValue: string;
  newValue: string;
}

export interface AuditTrailEntry {
  id: string;
  employeeId: string;
  action: "update";
  changedBy: string;
  changedAt: string;
  /** Auto-filled from detected field changes. */
  changes: FieldChange[];
  /** True when entry was produced by field-change detection. */
  autoFilled: boolean;
  /** Verification that stored changes match a fresh field-change detection. */
  verification: AuditVerification;
  note?: string;
}

export interface AuditVerification {
  status: "verified" | "mismatch" | "pending";
  matchedFieldCount: number;
  detectedFieldCount: number;
  message: string;
  checkedAt: string;
}

export type EmployeeUpdateInput = Partial<
  Record<AuditableEmployeeField, string>
>;

export interface UpdateEmployeeResult {
  employee: Employee;
  auditTrail: AuditTrailEntry;
  detectedChanges: FieldChange[];
}
