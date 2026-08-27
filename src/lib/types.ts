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

/** Kanban stages for the employee termination board. */
export type TerminationStage =
  | "requested"
  | "notice"
  | "clearance"
  | "exit_interview"
  | "completed";

export const TERMINATION_STAGES: TerminationStage[] = [
  "requested",
  "notice",
  "clearance",
  "exit_interview",
  "completed",
];

export const TERMINATION_STAGE_LABELS: Record<TerminationStage, string> = {
  requested: "Requested",
  notice: "Notice period",
  clearance: "Clearance",
  exit_interview: "Exit interview",
  completed: "Completed",
};

export type TerminationReason =
  | "resignation"
  | "end_of_contract"
  | "redundancy"
  | "performance"
  | "mutual_agreement";

export const TERMINATION_REASON_LABELS: Record<TerminationReason, string> = {
  resignation: "Resignation",
  end_of_contract: "End of contract",
  redundancy: "Redundancy",
  performance: "Performance",
  mutual_agreement: "Mutual agreement",
};

export interface TerminationCase {
  id: string;
  employeeId: string;
  stage: TerminationStage;
  reason: TerminationReason;
  requestedBy: string;
  lastWorkingDay: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/** Board card: termination case joined with employee display fields. */
export interface TerminationBoardItem extends TerminationCase {
  employeeCode: string;
  employeeName: string;
  department: string;
  jobTitle: string;
}

export interface MoveTerminationResult {
  item: TerminationBoardItem;
  previousStage: TerminationStage;
}
