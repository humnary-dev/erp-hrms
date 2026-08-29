import { EmployeeListQuery, DisciplinaryBoardListQuery, EmployeeContractBoardListQuery, EmployeeDocumentBoardListQuery, EmployeeFamilyBoardListQuery, EmployeeUnionBoardListQuery, PositionCompensationBoardListQuery, TerminationListQuery, TrainingEligibleEmployeesQuery, TrainingNeverTrainedEmployeesQuery, TrainingParticipantsListQuery, TrainingSessionListQuery, TransferListQuery } from "./types";

// Authenticated-user profile + avatar query keys (/users/me). Separate namespace from
// workforceKeys since these are about the actor, not workforce records.
export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
  avatarUrl: () => [...authKeys.all, "avatar-url"] as const,
};

export const workforceKeys = {
  all: ["workforce"] as const,
  employeeLists: () => [...workforceKeys.all, "employees", "list"] as const,
  employeeList: (query: EmployeeListQuery) => [...workforceKeys.employeeLists(), query] as const,
  employeeCount: (query: Pick<EmployeeListQuery, "employee_status" | "search">) =>
    [...workforceKeys.all, "employees", "count", query] as const,
  employeeDetail: (id: string) => [...workforceKeys.all, "employees", "detail", id] as const,
  employeePhoto: (id: string) => [...workforceKeys.all, "employees", id, "photo"] as const,
  positions: (id: string) => [...workforceKeys.all, "employees", id, "positions"] as const,
  contracts: (id: string) => [...workforceKeys.all, "employees", id, "contracts"] as const,
  bankAccounts: (id: string, unmask: boolean) => [...workforceKeys.all, "employees", id, "bank-accounts", unmask] as const,
  documents: (id: string) => [...workforceKeys.all, "employees", id, "documents"] as const,
  disciplinary: (id: string) => [...workforceKeys.all, "employees", id, "disciplinary-records"] as const,
  disciplinaryDetail: (id: string, recordId: string) => [...workforceKeys.all, "employees", id, "disciplinary-records", recordId] as const,
  family: (id: string) => [...workforceKeys.all, "employees", id, "family"] as const,
  jobHistory: (id: string) => [...workforceKeys.all, "employees", id, "job-history"] as const,
  employmentContracts: () => [...workforceKeys.all, "employment-contracts"] as const,
  codeHistory: (id: string) => [...workforceKeys.all, "employees", id, "code-history"] as const,
  employeeAuditLog: (id: string, filters?: { action?: string; fromDate?: string; toDate?: string }) =>
    [...workforceKeys.all, "employees", id, "audit-log", filters] as const,
  employeePaymentSettings: (id: string) => [...workforceKeys.all, "employees", id, "payment-settings"] as const,
  auditLog: () => [...workforceKeys.all, "audit-log"] as const,
  profileSetting: () => [...workforceKeys.all, "settings", "profile"] as const,
  employeeCodeConfig: () => [...workforceKeys.all, "settings", "employee-code-config"] as const,
  paymentSettings: () => [...workforceKeys.all, "settings", "payment-settings"] as const,
  annualLeavePayment: () => [...workforceKeys.all, "settings", "annual-leave-payment"] as const,
  annualLeaveEntitleTiers: () => [...workforceKeys.all, "settings", "annual-leave-entitlement-tiers"] as const,
  seniorityBonusTiers: () => [...workforceKeys.all, "settings", "seniority-bonus-tiers"] as const,
  salaryTaxBrackets: () => [...workforceKeys.all, "settings", "salary-tax-brackets"] as const,
  maternityLeavePayment: () => [...workforceKeys.all, "settings", "maternity-leave-payment"] as const,
  contractSeverance: () => [...workforceKeys.all, "settings", "contract-severance"] as const,
  seniorityPayment: () => [...workforceKeys.all, "settings", "seniority-payment"] as const,
  mealAllowancePayment: () => [...workforceKeys.all, "settings", "meal-allowance-payment"] as const,
  lunchAllowancePayment: () => [...workforceKeys.all, "settings", "lunch-allowance-payment"] as const,
  exceedOvertimePayment: () => [...workforceKeys.all, "settings", "exceed-overtime-payment"] as const,
  contractStageSetting: () => [...workforceKeys.all, "settings", "employment-contract-stage"] as const,
  contractExpiring: (params?: {
    within_days?: number;
    plant_id?: string;
    department_id?: string;
    urgency_tier?: string;
    contract_type_code?: string;
  }) =>
    [...workforceKeys.all, "contracts", "expiring", params] as const,
  contractEvaluations: (params?: { status?: string; plant_id?: string; department_id?: string; page?: number }) =>
    [...workforceKeys.all, "contracts", "evaluations", params] as const,
  terminations: (query?: TerminationListQuery) =>
    [...workforceKeys.all, "terminations", query] as const,
  transfers: (query?: TransferListQuery) =>
    [...workforceKeys.all, "transfers", query] as const,
  disciplinaryBoard: (query?: DisciplinaryBoardListQuery) =>
    [...workforceKeys.all, "disciplinary-board", query] as const,
  trainingProgrammes: () => [...workforceKeys.all, "training", "programmes"] as const,
  trainingProgrammesSettings: () => [...workforceKeys.all, "training", "programmes", "settings"] as const,
  trainingSessions: (query?: TrainingSessionListQuery) =>
    [...workforceKeys.all, "training", "sessions", query] as const,
  trainingNeverTrainedEmployees: (query?: TrainingNeverTrainedEmployeesQuery) =>
    [...workforceKeys.all, "training", "never-trained-employees", query] as const,
  trainingEligibleEmployees: (sessionId: string, query?: TrainingEligibleEmployeesQuery) =>
    [...workforceKeys.all, "training", "sessions", sessionId, "eligible-employees", query] as const,
  trainingParticipants: (sessionId: string, query?: TrainingParticipantsListQuery) =>
    [...workforceKeys.all, "training", "sessions", sessionId, "participants", query] as const,
  employeeDocumentBoard: (query?: EmployeeDocumentBoardListQuery) =>
    [...workforceKeys.all, "employee-document-board", query] as const,
  employeeContractBoard: (query?: EmployeeContractBoardListQuery) =>
    [...workforceKeys.all, "employee-contract-board", query] as const,
  unionMaster: () => [...workforceKeys.all, "unions", "master"] as const,
  employeeUnions: (employeeId: string) => [...workforceKeys.all, "employees", employeeId, "unions"] as const,
  employeeUnionBoard: (query?: EmployeeUnionBoardListQuery) =>
    [...workforceKeys.all, "employee-union-board", query] as const,
  employeeFamilyBoard: (query?: EmployeeFamilyBoardListQuery) =>
    [...workforceKeys.all, "employee-family-board", query] as const,
  positionCompensationBoard: (query?: PositionCompensationBoardListQuery) =>
    [...workforceKeys.all, "position-compensation-board", query] as const,
  contractNextSuggestion: (employeeId: string) => [...workforceKeys.all, "contracts", "next-suggestion", employeeId] as const,
  myPendingOffer: () => [...workforceKeys.all, "contracts", "my-pending-offer"] as const,
  plants: () => [...workforceKeys.all, "org", "plants"] as const,
  departmentTree: () => [...workforceKeys.all, "org", "departments"] as const,
  headcount: () => [...workforceKeys.all, "org", "headcount"] as const,
  orgChart: () => [...workforceKeys.all, "org", "chart"] as const,
  grades: () => [...workforceKeys.all, "grades"] as const,
  shifts: () => [...workforceKeys.all, "shifts"] as const,
  duplicates: (page: number) => [...workforceKeys.all, "duplicates", page] as const,
  bulkImportStatus: (jobId: string) => [...workforceKeys.all, "bulk-import", jobId] as const,
  userTableSetting: (tableKey: string) => [...workforceKeys.all, "user-settings", "table-columns", tableKey] as const,
  notifications: (params?: { unread_only?: boolean; page?: number; page_size?: number }) =>
    [...workforceKeys.all, "notifications", params] as const,
  notificationRules: () => [...workforceKeys.all, "settings", "notification-rules"] as const,
  plantNotificationRules: (plantId: string) =>
    [...workforceKeys.all, "plants", plantId, "notification-rules"] as const,
  notificationSummary: () => [...workforceKeys.all, "notifications", "summary"] as const,
  templates: (params?: { type?: string; is_current?: boolean; all_tenants?: boolean }) =>
    [...workforceKeys.all, "templates", params] as const,
};
