/**
 * Client-side mirror of backend/internal/consts/rbac.go's `RoutePermissions` allow-list —
 * "matching §4.2's Auth Role column exactly" per that file's own doc comment. There is no
 * frontend RBAC endpoint to fetch this from yet (Phase 4 routes are unbuilt), so this table is
 * hand-copied and MUST be treated as a duplicate source of truth: once a real
 * `GET /auth/permissions` (or equivalent) endpoint exists, this file should be deleted in favor
 * of reading the server's answer, not kept in sync by hand forever.
 */

export type Role =
  | "HR_ADMIN"
  | "HR_OFFICER"
  | "PAYROLL_MANAGER"
  | "SUPERVISOR"
  | "PLANT_MANAGER"
  | "EMPLOYEE"
  | "SYSTEM_ADMIN";

export type UserRole = Role;

export const ALL_ROLES: { value: UserRole; label: string }[] = [
  { value: "HR_ADMIN", label: "HR Admin" },
  { value: "HR_OFFICER", label: "HR Officer" },
  { value: "PAYROLL_MANAGER", label: "Payroll Manager" },
  { value: "SUPERVISOR", label: "Supervisor" },
  { value: "PLANT_MANAGER", label: "Plant Manager" },
  { value: "EMPLOYEE", label: "Employee (ESS)" },
  { value: "SYSTEM_ADMIN", label: "System Admin" },
];

export const ROLE_LABELS: Record<Role, string> = {
  HR_ADMIN: "HR Admin",
  HR_OFFICER: "HR Officer",
  PAYROLL_MANAGER: "Payroll Manager",
  SUPERVISOR: "Supervisor",
  PLANT_MANAGER: "Plant Manager",
  EMPLOYEE: "Employee (ESS)",
  SYSTEM_ADMIN: "System Admin",
};

export type PermissionModule =
  | "CORE-SHARED"
  | "HR-MANAGEMENT"
  | "ATTENDANCE-MANAGEMENT"
  | "OVERTIME-MANAGEMENT"
  | "LEAVE-MANAGEMENT"
  | "LOAN-MANAGEMENT"
  | "EMPLOYMENT-CONTRACTS"
  | "OFFBOARDING-MANAGEMENT"
  | "BENEFITS-ENROLLMENT"
  | "BIOMETRIC-ACCESS-CONTROL"
  | "PAYROLL"
  | "EXPENSE-REIMBURSEMENT"
  | "PERFORMANCE-MANAGEMENT"
  | "TRAINING-MANAGEMENT"
  | "DOCUMENT-MANAGEMENT";

export interface PermissionModuleInfo {
  id: PermissionModule;
  label: string;
  category: "Core" | "Workforce" | "Payroll & Benefits" | "Talent & Compliance";
  description: string;
  defaultRoles: Role[];
}

export const PERMISSION_MODULES: PermissionModuleInfo[] = [
  { id: "CORE-SHARED", label: "1. Core-Shared", category: "Core", description: "Master organizational entities, plants, departments, lines, cost centers & settings", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "PLANT_MANAGER"] },
  { id: "HR-MANAGEMENT", label: "2. HR Management", category: "Workforce", description: "Employee lifecycle, registry master, position assignments & directory", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER"] },
  { id: "ATTENDANCE-MANAGEMENT", label: "3. Attendance Management", category: "Workforce", description: "Timecard tracking, biometric log reconciliation & shift anomaly resolution", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER", "SUPERVISOR"] },
  { id: "OVERTIME-MANAGEMENT", label: "4. Overtime Management", category: "Workforce", description: "OT pre-approval workflows, factory floor hour caps & overtime calculation", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "SUPERVISOR", "PLANT_MANAGER"] },
  { id: "LEAVE-MANAGEMENT", label: "5. Leave Management", category: "Workforce", description: "Annual leave accrual, sick leave verification & time-off approvals", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER", "SUPERVISOR"] },
  { id: "LOAN-MANAGEMENT", label: "6. Loan Management", category: "Payroll & Benefits", description: "Employee salary advances, company loan schedules & payroll deduction plans", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "PAYROLL_MANAGER"] },
  { id: "EMPLOYMENT-CONTRACTS", label: "7. Employment Contracts", category: "Workforce", description: "Contract template generation, probation renewals & labor law compliance", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER"] },
  { id: "OFFBOARDING-MANAGEMENT", label: "8. Offboarding Management", category: "Workforce", description: "Exit interviews, clearance checklists, severance calc & PII right-to-erasure", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN"] },
  { id: "BENEFITS-ENROLLMENT", label: "9. Benefits Enrollment", category: "Payroll & Benefits", description: "Health insurance, statutory social security & voluntary benefits enrollment", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "PAYROLL_MANAGER"] },
  { id: "BIOMETRIC-ACCESS-CONTROL", label: "10. Biometric Access Control", category: "Core", description: "Gate terminal hardware enrollment, fingerprint sync & access point logs", defaultRoles: ["SYSTEM_ADMIN", "PLANT_MANAGER"] },
  { id: "PAYROLL", label: "11. Payroll Engine", category: "Payroll & Benefits", description: "Gross-to-net computation, salary tax withholding & bank disbursement files", defaultRoles: ["SYSTEM_ADMIN", "PAYROLL_MANAGER"] },
  { id: "EXPENSE-REIMBURSEMENT", label: "12. Expense Reimbursement", category: "Payroll & Benefits", description: "Travel, medical & operational voucher claim processing & payout approvals", defaultRoles: ["SYSTEM_ADMIN", "PAYROLL_MANAGER", "SUPERVISOR"] },
  { id: "PERFORMANCE-MANAGEMENT", label: "13. Performance Management", category: "Talent & Compliance", description: "KPI appraisals, skill grade assessments & annual promotion reviews", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "SUPERVISOR"] },
  { id: "TRAINING-MANAGEMENT", label: "14. Training Management", category: "Talent & Compliance", description: "Safety certifications, vocational skill training & compliance tracking", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER"] },
  { id: "DOCUMENT-MANAGEMENT", label: "15. Document Management", category: "Talent & Compliance", description: "Secure document vault, statutory ID archiving & 30s presigned previewer", defaultRoles: ["SYSTEM_ADMIN", "HR_ADMIN", "HR_OFFICER"] },
];

export function hasModulePermission(role: Role, moduleId: PermissionModule): boolean {
  const mod = PERMISSION_MODULES.find((m) => m.id === moduleId);
  if (!mod) return false;
  return mod.defaultRoles.includes(role);
}

function has(role: Role, allow: Role[]): boolean {
  return allow.includes(role);
}

/** GET /api/v1/workforce/employees — rbac.go: {HR_ADMIN, HR_OFFICER, PAYROLL_MANAGER}. */
export function canListEmployees(role: Role): boolean {
  return has(role, ["HR_ADMIN", "HR_OFFICER", "PAYROLL_MANAGER"]);
}

/** POST /api/v1/workforce/employees — rbac.go: {HR_ADMIN, HR_OFFICER}. */
export function canAddEmployee(role: Role): boolean {
  return has(role, ["HR_ADMIN", "HR_OFFICER"]);
}

/** POST .../terminate and .../reinstate — rbac.go: {HR_ADMIN} for both. */
export function canTerminate(role: Role): boolean {
  return has(role, ["HR_ADMIN"]);
}
export function canReinstate(role: Role): boolean {
  return has(role, ["HR_ADMIN"]);
}

/**
 * Bank-account unmask (`?unmask=true`) — not itemized in rbac.go's route table (bank-account
 * GET is {HR_ADMIN, PAYROLL_MANAGER}), but Phase 6's own checklist item names PAYROLL_MANAGER as
 * the role additionally required to unmask account_no specifically, separately audit-logged.
 */
export function canUnmaskBankAccount(role: Role): boolean {
  return role === "PAYROLL_MANAGER";
}

/** PII right-to-erasure — no rbac.go row exists yet; scoped per Phase 6's own item text. */
export function canErasePii(role: Role): boolean {
  return has(role, ["HR_ADMIN", "SYSTEM_ADMIN"]);
}

/**
 * Formula editor + employee-code scheme settings — Phase 6 item text: "SYSTEM_ADMIN only".
 * Matches rbac.go's PUT employee-code-config and POST/PATCH payment-settings catalog rows.
 */
export function canEditFormulasAndCodeScheme(role: Role): boolean {
  return role === "SYSTEM_ADMIN";
}

/** GET /api/v1/workforce/audit-log (global) — rbac.go: {SYSTEM_ADMIN} only. */
export function canViewGlobalAuditLog(role: Role): boolean {
  return role === "SYSTEM_ADMIN";
}

/** GET /api/v1/workforce/employees/:id/audit-log — rbac.go: {HR_ADMIN, SYSTEM_ADMIN}. */
export function canViewEmployeeAuditLog(role: Role): boolean {
  return has(role, ["HR_ADMIN", "SYSTEM_ADMIN"]);
}

/** GET /api/v1/workforce/employees/:id/payment-settings — rbac.go: {HR_ADMIN, PAYROLL_MANAGER}. */
export function canViewPaymentSettings(role: Role): boolean {
  return has(role, ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"]);
}

/** GET /api/v1/workforce/employees/:id/code-history — rbac.go: {HR_ADMIN}. */
export function canViewCodeHistory(role: Role): boolean {
  return has(role, ["HR_ADMIN"]);
}

export const ACTION_PERMISSIONS: Record<string, Role[]> = {
  "employees:create": ["HR_ADMIN", "HR_OFFICER"],
  "employees:edit": ["HR_ADMIN", "HR_OFFICER"],
  "employees:terminate": ["HR_ADMIN"],
  "employees:reinstate": ["HR_ADMIN"],
  "employees:erase_pii": ["HR_ADMIN", "SYSTEM_ADMIN"],
  "bank_account:unmask": ["PAYROLL_MANAGER"],
  // POST/PATCH /employees/:id/bank-accounts[/:accId] — rbac.go: {HR_ADMIN}.
  "bank_account:write": ["HR_ADMIN"],
  "audit_log:global": ["SYSTEM_ADMIN"],
  "settings:employee_code": ["HR_ADMIN", "SYSTEM_ADMIN"],
  "settings:employee_code_edit": ["SYSTEM_ADMIN"],
  "settings:payment": ["SYSTEM_ADMIN"],
  "settings:payment_view": ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  // Settings Module payroll policy config (Settings_Module_backend.md rbac.go rows 96-112):
  // GET routes allow HR_ADMIN/SYSTEM_ADMIN/PAYROLL_MANAGER, all write routes (PUT/POST/PATCH/DELETE)
  // restrict to HR_ADMIN/SYSTEM_ADMIN only.
  "settings:policy_view": ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "settings:policy_edit": ["HR_ADMIN", "SYSTEM_ADMIN"],
  "disciplinary:create": ["HR_ADMIN", "HR_OFFICER"],
  "disciplinary:edit": ["HR_ADMIN"],
  "disciplinary:close": ["HR_ADMIN"],
  "terminations:export": ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "terminations:report": ["HR_ADMIN", "HR_OFFICER", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "transfers:export": ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "transfers:report": ["HR_ADMIN", "HR_OFFICER", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "disciplinary-board:export": ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "disciplinary-board:report": ["HR_ADMIN", "HR_OFFICER", "SYSTEM_ADMIN"],
  "employee-unions:export": ["HR_ADMIN", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "employee-unions:report": ["HR_ADMIN", "HR_OFFICER", "PAYROLL_MANAGER", "SYSTEM_ADMIN"],
  "employee-documents:export": ["HR_ADMIN", "HR_OFFICER"],
  "employee-documents:report": ["HR_ADMIN", "HR_OFFICER"],
  "employee-contracts:export": ["HR_ADMIN", "SYSTEM_ADMIN", "PLANT_MANAGER", "PAYROLL_MANAGER"],
  "employee-contracts:report": ["HR_ADMIN", "SYSTEM_ADMIN", "PLANT_MANAGER", "PAYROLL_MANAGER"],
  "training:report": ["HR_ADMIN", "HR_OFFICER", "SYSTEM_ADMIN"],
  "union:membership_create": ["HR_ADMIN", "HR_OFFICER"],
  "union:membership_edit": ["HR_ADMIN"],
  // POST/PATCH/DELETE /org/departments — rbac.go: {HR_ADMIN, SYSTEM_ADMIN}.
  "departments:create": ["HR_ADMIN", "SYSTEM_ADMIN"],
  "departments:edit": ["HR_ADMIN", "SYSTEM_ADMIN"],
  "departments:delete": ["HR_ADMIN", "SYSTEM_ADMIN"],
  // Org Chart
  "org_chart:view": ["HR_ADMIN", "SYSTEM_ADMIN", "PLANT_MANAGER", "HR_OFFICER"],
  "org_chart:assign": ["HR_ADMIN", "SYSTEM_ADMIN"],
};

export function hasPermission(role: Role, action: keyof typeof ACTION_PERMISSIONS): boolean {
  const allowedRoles = ACTION_PERMISSIONS[action];
  if (!allowedRoles) return false;
  return allowedRoles.includes(role);
}

export type RegistryAccessLevel = "full" | "my-team" | "my-profile" | "blocked";

export function registryAccessLevel(role: Role): RegistryAccessLevel {
  if (canListEmployees(role)) return "full";
  if (role === "SUPERVISOR") return "my-team";
  if (role === "EMPLOYEE") return "my-profile";
  return "blocked";
}
