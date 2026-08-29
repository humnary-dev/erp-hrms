/**
 * Backend DTO shapes — mirrored directly from the real Go request/response structs in
 * backend/api/v1/workforce/*.go (Phase 4, landed) rather than modules/MOD-01_HRM_Workforce.md §4.4
 * alone, since the live controllers are now the source of truth and drifted from the doc in a few
 * places (see todos/MOD-01_HRM_Workforce_frontend.md Phase 7's "Contract drift check" note):
 *  - `employee_type` (string) on the list/detail response was renamed to `employment_contract`
 *    (a RefBrief) — confirmed against api/v1/workforce/employees.go's EmployeeListItem.
 *  - There is no `audit_status` field anywhere in the real employees schema/API — it was a Phase 6
 *    frontend invention with no backend column or endpoint support. Left out entirely here.
 *  - `GET /employees/:id` does NOT return nested `contracts`/`position_history`/`bank_accounts`/
 *    `documents`/`disciplinary_records`/`audit_logs`/`code_history` arrays the way the old mock did —
 *    each of those is its own endpoint (`/employees/:id/contracts`, `/positions`, `/bank-accounts`,
 *    `/documents`, `/disciplinary-records`, `/audit-log`, `/code-history`). EmployeeDetailDTO below
 *    is flat, matching the real `EmployeeDetail` Go struct; the sub-resources have their own DTOs
 *    and are fetched via their own hooks (src/hooks/useEmployeeSubResources.ts).
 */

export interface RefDTO {
  id: string;
  name: string;
  code?: string;
  other_name?: string;
  point?: number;
}

export interface EmployeeListItemDTO {
  id: string;
  emp_code: string;
  badge_no: string;
  full_name: string;
  preferred_name?: string;
  gender?: string;
  date_of_birth?: string;
  state?: string;
  city?: string;
  department?: RefDTO;
  plant?: RefDTO;
  line?: RefDTO;
  cost_center?: RefDTO;
  shift?: RefDTO;
  grade?: RefDTO;
  position?: RefDTO;
  employment_contract?: RefDTO;
  basic_wage_monthly?: number;
  overtime_basic_wage_monthly?: number;
  employee_status: string;
  join_date: string;
  biometric_enrolled: boolean;
  photo_url?: string;
  mobile_primary?: string;
  nssf_no?: string;
  created_by?: string;
  created_by_user?: RefDTO;
  created_at: string;
  updated_at: string;
}

export interface EmployeeDetailDTO extends EmployeeListItemDTO {
  preferred_name?: string;
  date_of_birth: string;
  gender?: string;
  blood_type?: string;
  national_id: string;
  mobile_secondary?: string;
  emergency_contact_name?: string;
  emergency_contact_mobile?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  nationality?: RefDTO;
  basic_wage_monthly: number;
  overtime_basic_wage_monthly: number;
  position_bonus?: number;
  skill_bonus?: number;
  probation_end_date?: string;
  labor_book_no?: string;
  pay_frequency: string;
  currency: string;
  reports_to?: RefDTO;
  hazardous_duty_flag: boolean;
  biometric_method?: string;
  is_archived: boolean;
  nssf_no?: string;
  marital_status?: string;
  emergency_contact_relationship?: string;
  is_non_expat?: boolean;
  latest_contract?: EmployeeContractBriefDTO;
}

export interface EmployeeContractBriefDTO {
  id: string;
  employment_contract?: RefDTO;
  contract_from?: string;
  contract_to?: string;
  duration?: number;
  status?: string;
  basic_salary?: number;
  other_name?: string;
}

export interface PaginatedDTO<T> {
  data: T[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

// --- Position & Contract history (GET /employees/:id/positions, /contracts) ---

export interface PositionHistoryItemDTO {
  id: string;
  valid_from: string;
  valid_to?: string;
  plant?: RefDTO;
  department?: RefDTO;
  line?: RefDTO;
  shift?: RefDTO;
  grade?: RefDTO;
  position?: RefDTO;
  skill?: RefDTO;
  reports_to?: RefDTO;
  basic_wage_monthly: number;
  overtime_basic_wage_monthly: number;
  position_bonus?: number;
  skill_bonus?: number;
  currency?: string;
  change_reason: string;
}

export interface ContractHistoryItemDTO {
  id: string;
  employment_contract?: RefDTO;
  contract_from?: string;
  contract_to?: string;
  duration?: number;
  status: string;
  basic_salary?: number;
  created_at: string;
  // True when a generated contract-report PDF has been persisted against this contract row, so the
  // Contract History tab can re-serve it as the contract's preview instead of regenerating.
  report_attached?: boolean;
  report_generated_at?: string;
}

/** POST /employees/:id/contracts — records a new contract row (initial or renewal); the backend
 * supersedes whatever contract was previously ACTIVE for this employee (see ContractCreate). */
export interface ContractHistoryCreateRequest {
  employment_contract_id: string;
  contract_from: string;
  duration_months?: number; // 0/omitted = indefinite (contract_to left unset)
  basic_salary?: number;
  other_name?: string;
}

export interface ContractPrintDTO {
  url: string;
  expires_in_seconds: number;
  // false when the source template's format (.doc) can't be merged into — the boilerplate PDF is
  // returned as-is, with no per-employee data filled in. Also false when `stored` is true (a stored
  // report is re-served as-is, no merge runs on this call).
  merged: boolean;
  // true when the response re-serves a previously attached report from storage instead of
  // generating fresh on this call (regenerate=false and a report was already attached).
  stored?: boolean;
}

export interface ContractsPrintMergedDTO {
  url: string;
  expires_in_seconds: number;
  total_employees: number;
  merged_employees: number;
  skipped_count: number;
}

/** Shared response shape for the three Employee List Actions dropdown report endpoints below —
 * none of them report a `merged` flag (unlike ContractPrintDTO) since each always falls back to a
 * built-in HTML layout rather than an unmerged boilerplate when no tenant template is uploaded. */
export interface ReportPrintDTO {
  url: string;
  expires_in_seconds: number;
}

export interface EmployeeFamilyMemberDTO {
  id: string;
  family_type: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD";
  name: string;
  other_name?: string;
  date_of_birth?: string;
  telephone?: string;
  job?: string;
  is_living_together: boolean;
  is_tax_dependent: boolean;
}

export interface CreateFamilyMemberRequest {
  family_type: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD";
  name: string;
  other_name?: string;
  date_of_birth?: string;
  telephone?: string;
  job?: string;
  is_living_together: boolean;
  is_tax_dependent: boolean;
}

export interface PatchFamilyMemberRequest {
  family_type?: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD";
  name?: string;
  other_name?: string;
  date_of_birth?: string;
  telephone?: string;
  job?: string;
  is_living_together?: boolean;
  is_tax_dependent?: boolean;
}

/** GET /employees/:id/job-history — real backend endpoint for prior work experience
 *  (backend/api/v1/workforce/position_compensation.go's JobHistoryItem), backing the Experience
 *  History tab. position/skill are looked up refs, present only when the entry was created with a
 *  position_id/skill_id. */
export interface EmployeeJobHistoryDTO {
  id: string;
  company_name: string;
  employment_year?: string;
  position?: RefDTO;
  skill?: RefDTO;
}

export interface CreateJobHistoryRequest {
  company_name: string;
  employment_year?: string;
  position_id?: string;
  skill_id?: string;
}

/** Backend's JobHistoryPatchReq only accepts company_name/employment_year — position_id/skill_id
 *  are set once at creation and not patchable (backend/internal/logic/workforce/
 *  position_compensation_jobhistory.go's JobHistoryPatch). */
export interface PatchJobHistoryRequest {
  company_name?: string;
  employment_year?: string;
}

export interface EmploymentContractItemDTO {
  id: string;
  code: string;
  name: string;
  other_name?: string;
  default_duration_months?: number;
  default_basic_wage_monthly?: number;
  next_employment_contract_id?: string;
  next_contract?: RefDTO;
  is_active: boolean;
  display_order?: number;
  // The CONTRACT-type template Contract History's Print action uses for this contract type — the
  // only way a template is associated with a contract type (a template isn't tied to one at
  // upload time). Empty means Print is unavailable for this contract type until one is picked.
  template_id?: string;
  template?: RefDTO;
}

export interface EmploymentContractCreateReq {
  code: string;
  name: string;
  other_name?: string;
  default_duration_months?: number;
  default_basic_wage_monthly?: number;
  next_employment_contract_id?: string;
  template_id?: string;
  is_active?: boolean;
  display_order?: number;
}

export interface EmploymentContractPatchReq {
  id: string;
  code?: string;
  name?: string;
  other_name?: string;
  default_duration_months?: number;
  default_basic_wage_monthly?: number;
  next_employment_contract_id?: string;
  template_id?: string;
  is_active?: boolean;
  display_order?: number;
}

// --- Bank accounts (GET /employees/:id/bank-accounts?unmask=) ---

export interface BankAccountItemDTO {
  id: string;
  account_holder: string;
  bank_name: string;
  account_no: string; // masked unless ?unmask=true and caller is PAYROLL_MANAGER
  ifsc_code?: string;
  swift_code?: string;
  account_type: string;
  split_pct: number;
  is_primary: boolean;
  is_active: boolean;
  hold_until?: string;
}

// --- Documents (GET /employees/:id/documents) ---

export interface DocumentItemDTO {
  id: string;
  doc_type: string;
  doc_label: string;
  doc_no?: string;
  file_hash?: string;
  mime_type?: string;
  expiry_date?: string;
  is_verified: boolean;
  verified_at?: string;
  uploaded_at: string;
  is_current: boolean;
}

// --- Document OCR detect (POST /employees/:id/documents/detect) ---
// Confidence is 0..1; 0 means the field was not detected. The uploader always confirms before
// upload — these are editable suggestions, never authoritative.

export interface DocumentDetectDTO {
  doc_no: string;
  issued_date: string;
  expiry_date: string;
  doc_no_confidence: number;
  issued_date_confidence: number;
  expiry_date_confidence: number;
}

// --- Document upload (POST /employees/:id/documents) ---

export interface DocumentUploadDTO {
  id: string;
  doc_no: string;
  file_hash: string;
}

// --- Disciplinary records (GET/POST /employees/:id/disciplinary-records) ---

export interface DisciplinaryListItemDTO {
  id: string;
  record_type: string;
  severity: string;
  reference_no: string;
  incident_date: string;
  violation_summary: string;
  status: string;
}

export interface DisciplinaryScanItemDTO {
  doc_id: string;
  doc_label: string;
  uploaded_at: string;
}

export interface DisciplinaryDetailDTO extends DisciplinaryListItemDTO {
  description?: string;
  issued_by?: string;
  issued_at: string;
  approved_by?: string;
  approved_at?: string;
  acknowledged_by_employee: boolean;
  acknowledged_at?: string;
  resolution_notes?: string;
  resolved_by?: string;
  resolved_at?: string;
  scans: DisciplinaryScanItemDTO[];
}

// PATCH /employees/:id/disciplinary-records/:recordId — status/acknowledgement/resolution update.
// resolved_by is deliberately not a client-supplied field: the backend always derives it from the
// acting user (disciplinary.go's UpdateDisciplinaryStatus), so there's nothing for the client to
// send there.
export interface DisciplinaryPatchReq {
  status?: string;
  acknowledged_by_employee?: boolean;
  resolution_notes?: string;
}

// --- Code history (GET /employees/:id/code-history) ---

export interface CodeHistoryItemDTO {
  emp_code: string;
  line?: RefDTO;
  valid_from: string;
  valid_to?: string;
  change_reason: string;
}

// --- Audit log (GET /employees/:id/audit-log, GET /audit-log) ---

export interface AuditLogItemDTO {
  id: string;
  employee_id: string;
  action: string;
  field_name?: string;
  old_value?: string;
  new_value?: string;
  changed_by: string;
  changed_at: string;
  change_reason?: string;
  ip_address?: string;
  user_agent?: string;
}

// --- Employee code settings ---

export interface EmployeeCodeConfigDTO {
  scheme: "NUMBER_ONLY" | "PREFIX_GLOBAL_NUMBER" | "PREFIX_LINE_SCOPED_NUMBER";
  static_prefix?: string;
  number_digit_length: number;
  separator: string;
  transfer_line_change_emp_code: boolean;
  updated_at?: string;
}

// --- Payment settings catalog (GET/POST /payment-settings) ---

export interface PaymentSettingCatalogItemDTO {
  id: string;
  code: string;
  name: string;
  category: "BENEFIT" | "LOSS" | "TOTAL";
  calc_type: "FIXED_AMOUNT" | "FORMULA";
  is_required: boolean;
  formula_version?: number;
  is_active: boolean;
}

export interface FormulaTestCaseDTO {
  context: Record<string, unknown>;
  base_value: number;
  expected: number;
}

export interface PaymentSettingCreateRequest {
  code: string;
  name: string;
  category: "BENEFIT" | "LOSS" | "TOTAL";
  calc_type: "FIXED_AMOUNT" | "FORMULA";
  is_required: boolean;
  formula?: string;
  formula_test_cases?: FormulaTestCaseDTO[];
  approved_by?: string;
  display_order?: number;
}

// --- Employee payment-setting assignment (GET/POST /employees/:id/payment-settings) ---

export interface EmployeePaymentSettingItemDTO {
  id: string;
  payment_setting?: RefDTO;
  value: number;
  valid_from: string;
  valid_to?: string;
  approved_by?: string;
}

export interface AssignPaymentSettingRequest {
  payment_setting_id: string;
  value: number;
  valid_from: string;
  change_reason?: string;
  approved_by: string;
}

// --- Duplicate queue (GET/POST /employees/duplicates) ---

export interface DuplicateListItemDTO {
  id: string;
  new_employee: RefDTO;
  matched_employee: RefDTO;
  match_type: string;
  status: string;
  created_at: string;
}

// --- Bulk import (POST /employees/bulk-import, GET /employees/bulk-import/:jobId) ---

export interface BulkImportStatusDTO {
  job_id: string;
  status: string;
  total_rows: number;
  processed_rows: number;
  success_count: number;
  error_count: number;
  error_report?: string; // raw JSON array, passed through as-is
  created_at: string;
  completed_at?: string;
}

// --- Org structure dropdowns ---

export interface PlantListItemDTO {
  id: string;
  name: string;
  code: string;
  headcount: number;
  authorized_headcount: number; // plant-level target capacity (top-down), 0 = not set
}

export interface DepartmentTreeNodeDTO {
  id: string;
  name: string;
  code: string;
  plant_id: string;
  plant?: RefDTO;
  parent_department_id?: string;
  authorized_headcount?: number;
  display_order_no?: number;
  is_active: boolean;
  children?: DepartmentTreeNodeDTO[];
}

// plant_id is the department-plant relationship — an existing plants.id, never a plant name. The
// backend (org_structure.go) rejects any plant_id that doesn't resolve to a real plants row for the
// tenant; it never accepts or matches on a display name.
export interface DepartmentCreateRequest {
  code: string;
  name: string;
  plant_id: string;
  parent_department_id?: string;
  authorized_headcount?: number;
  display_order_no?: number;
  is_active: boolean;
}

export type DepartmentUpdateRequest = DepartmentCreateRequest;

// GET /org/headcount — authorized vs. actual headcount per department, with production lines
// nested under their owning department (api/v1/workforce/org_structure.go's HeadcountRow /
// LineHeadcountRow).
export interface LineHeadcountRowDTO {
  line: RefDTO;
  actual_headcount: number;
}

export interface HeadcountRowDTO {
  department: RefDTO;
  plant: RefDTO;
  authorized_headcount: number;
  actual_headcount: number;
  lines: LineHeadcountRowDTO[];
}

export type EmployeeListQuery = {
  page?: number;
  page_size?: number;
  sort?: string;
  search?: string;
  fields?: string;
  plant_id?: string;
  department_id?: string;
  // Comma-separated multi-select variants for the department/line treeview — take precedence over
  // department_id server-side when present (api/v1/workforce/employees.go's EmployeeListReq).
  department_ids?: string;
  line_ids?: string;
  employee_type?: string; // alias, resolved server-side against tbl_employment_contract.code
  employee_status?: string;
  shift_id?: string;
  grade_id?: string;
  union_id?: string;
  // Advanced demographic filters — sex/age_min/age_max/nationality_id/bank_status/nssf_status all
  // map directly onto api/v1/workforce/employees.go's EmployeeListReq query params.
  sex?: string;    // "MALE" | "FEMALE" | "OTHER"
  age_min?: number; // inclusive lower bound, derived client-side from the age-bucket select
  age_max?: number; // inclusive upper bound; omitted means open-ended (e.g. "51+")
  nationality_id?: string;
  bank_status?: string; // "HAS" | "NOT_YET"
  nssf_status?: string; // "HAS" | "NOT_YET"
  // Join-date range filters (YYYY-MM-DD strings, inclusive) — derived client-side from the
  // "joined" preset select in AdvancedFilterModal, following the same pattern as age_min/age_max.
  join_date_from?: string;
  join_date_to?: string;
};

/** POST /employees — api/v1/workforce/employees.go's EmployeeCreateReq. */
export interface CreateEmployeeRequest {
  badge_no: string;
  full_name: string;
  preferred_name?: string;
  date_of_birth: string;
  gender?: string;
  blood_type?: string;
  national_id: string;
  mobile_primary: string;
  mobile_secondary?: string;
  emergency_contact_name?: string;
  emergency_contact_mobile?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  nationality_id?: string;
  employment_contract_id: string;
  basic_wage_monthly: number;
  overtime_basic_wage_monthly?: number;
  join_date: string;
  probation_end_date?: string;
  pay_frequency?: string;
  currency?: string;
  plant_id: string;
  department_id: string;
  line_id?: string;
  shift_id?: string;
  grade_id?: string;
  reports_to_id?: string;
  hazardous_duty_flag?: boolean;
  acknowledge_duplicate_warning?: boolean;
}

/** POST /employees/:id/disciplinary-records — api/v1/workforce/disciplinary.go's DisciplinaryCreateReq. */
export interface CreateDisciplinaryRecordRequest {
  department_id: string;
  record_type: "VERBAL_WARNING" | "WRITTEN_WARNING" | "SHOW_CAUSE_NOTICE" | "SUSPENSION" | "TERMINATION_NOTICE";
  severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  incident_date: string;
  violation_summary: string;
  description?: string;
}

/** POST /employees/:id/terminate — api/v1/workforce/employees.go's EmployeeTerminateReq. */
export interface TerminateEmployeeRequest {
  notice_date?: string;
  termination_date: string;
  termination_type: "RESIGNED" | "TERMINATED" | "ABANDONMENT" | "REDUNDANT";
  termination_reason: string; // min 20 chars, enforced client + server side
}

export interface ReinstateEmployeeRequest {
  reason: string;
}

/** GET /terminations — api/v1/workforce/terminations.go's TerminationListItem. */
export interface TerminationListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  plant?: RefDTO;
  termination_date: string;
  notice_date?: string;
  termination_type: "RESIGNED" | "TERMINATED" | "ABANDONMENT" | "REDUNDANT";
  termination_reason: string;
  previous_status: string;
  created_at: string;
}

export interface TerminationListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  termination_type?: string;
  termination_date_from?: string;
  termination_date_to?: string;
  without_notice?: boolean;
}

export interface TerminationExportRequest {
  reason_code: string;
  employee_ids?: string[];
  termination_type?: string;
  termination_date_from?: string;
  termination_date_to?: string;
  without_notice?: boolean;
  search?: string;
  format?: "xlsx" | "csv";
}

export interface TerminationExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface TerminationReportRequest {
  employee_ids?: string[];
  termination_type?: string;
  termination_date_from?: string;
  termination_date_to?: string;
  without_notice?: boolean;
  search?: string;
}

export interface TerminationReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** GET /transfers — api/v1/workforce/transfers.go's TransferListItem. */
export interface TransferListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  transfer_date: string;
  from_department?: RefDTO;
  from_line?: RefDTO;
  from_plant?: RefDTO;
  to_department?: RefDTO;
  to_line?: RefDTO;
  to_plant?: RefDTO;
  created_at: string;
}

export interface TransferListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  transfer_date_from?: string;
  transfer_date_to?: string;
  from_department_id?: string;
  from_line_id?: string;
  target_department_id?: string;
  target_line_id?: string;
}

export interface TransferExportRequest {
  reason_code: string;
  employee_ids?: string[];
  transfer_date_from?: string;
  transfer_date_to?: string;
  from_department_id?: string;
  from_line_id?: string;
  target_department_id?: string;
  target_line_id?: string;
  search?: string;
  format?: "xlsx" | "csv";
}

export interface TransferExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface TransferReportRequest {
  employee_ids?: string[];
  transfer_date_from?: string;
  transfer_date_to?: string;
  from_department_id?: string;
  from_line_id?: string;
  target_department_id?: string;
  target_line_id?: string;
  search?: string;
}

export interface TransferReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** GET /disciplinary-board — api/v1/workforce/disciplinary_board.go's DisciplinaryBoardListItem. */
export interface DisciplinaryBoardListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  line?: RefDTO;
  position?: RefDTO;
  record_type: string;
  severity: string;
  reference_no: string;
  incident_date: string;
  violation_summary: string;
  status: string;
  issued_at?: string;
}

export interface DisciplinaryBoardListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  incident_date_from?: string;
  incident_date_to?: string;
  department_id?: string;
  line_id?: string;
  position_id?: string;
  record_type?: string;
  severity?: string;
  status?: string;
}

export interface DisciplinaryBoardExportRequest {
  reason_code: string;
  employee_ids?: string[];
  incident_date_from?: string;
  incident_date_to?: string;
  department_id?: string;
  line_id?: string;
  position_id?: string;
  record_type?: string;
  severity?: string;
  status?: string;
  search?: string;
  format?: "xlsx" | "csv";
}

export interface DisciplinaryBoardExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface DisciplinaryBoardReportRequest {
  employee_ids?: string[];
  incident_date_from?: string;
  incident_date_to?: string;
  department_id?: string;
  line_id?: string;
  position_id?: string;
  record_type?: string;
  severity?: string;
  status?: string;
  search?: string;
}

export interface DisciplinaryBoardReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** GET /training/programmes — TrainingProgrammeItem. */
export interface TrainingProgrammeDTO {
  id: string;
  name: string;
  category?: string;
  is_active?: boolean;
}

export interface TrainingProgrammeCreateRequest {
  name: string;
  category?: string;
}

export interface TrainingProgrammeUpdateRequest {
  name?: string;
  category?: string;
  is_active?: boolean;
}

/** GET /training/sessions — TrainingSessionListItem. */
export interface TrainingSessionListItemDTO {
  id: string;
  session_date: string;
  programme?: RefDTO;
  location?: string;
  trainer?: string;
  description?: string;
  status: string;
  participant_count: number;
  created_at?: string;
}

export interface TrainingSessionListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  programme_id?: string;
  session_date_from?: string;
  session_date_to?: string;
  position_id?: string;
}

export interface TrainingSessionCreateRequest {
  programme_id: string;
  session_date: string;
  location?: string;
  trainer?: string;
  description?: string;
}

export interface TrainingSessionUpdateRequest {
  session_date?: string;
  location?: string;
  trainer?: string;
  description?: string;
}

export interface TrainingEligibleEmployeeDTO {
  id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  line?: RefDTO;
  position?: RefDTO;
}

export interface TrainingEligibleEmployeesQuery {
  page?: number;
  page_size?: number;
  search?: string;
  department_id?: string;
  line_id?: string;
  position_id?: string;
}

export interface TrainingNeverTrainedEmployeesQuery {
  page?: number;
  page_size?: number;
  search?: string;
  department_id?: string;
  line_id?: string;
  position_id?: string;
}

export interface TrainingParticipantsAddRequest {
  employee_ids: string[];
}

export interface TrainingParticipantsAddResponse {
  added: number;
}

/** GET /training/sessions/:id/participants — TrainingParticipantItem. */
export interface TrainingParticipantDTO {
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  line?: RefDTO;
  position?: RefDTO;
  status: string;
}

export interface TrainingParticipantsListQuery {
  page?: number;
  page_size?: number;
  search?: string;
}

export interface TrainingParticipantStatusUpdate {
  employee_id: string;
  status: string;
}

export interface TrainingParticipantsUpdateRequest {
  participants: TrainingParticipantStatusUpdate[];
}

export interface TrainingParticipantsUpdateResponse {
  updated: number;
}

export interface TrainingSessionPrintPdfResponse {
  url: string;
  expires_in_seconds: number;
}

export interface TrainingReportRequest {
  session_ids: string[];
}

export interface TrainingReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface TrainingStatsDTO {
  total_sessions: number;
  scheduled_sessions: number;
  programme_count: number;
  never_trained_employees: number;
}

/** GET /employee-documents — EmployeeDocumentBoardListItem. */
export interface EmployeeDocumentBoardListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  line?: RefDTO;
  doc_type: string;
  doc_label: string;
  doc_no?: string;
  issued_date?: string;
  expiry_date?: string;
  is_verified: boolean;
  uploaded_at: string;
}

export interface EmployeeDocumentBoardListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  doc_type?: string;
  expiry_date_from?: string;
  expiry_date_to?: string;
}

export interface EmployeeDocumentBoardExportRequest {
  reason_code: string;
  employee_ids?: string[];
  doc_type?: string;
  expiry_date_from?: string;
  expiry_date_to?: string;
  search?: string;
  format?: "xlsx" | "csv";
}

export interface EmployeeDocumentBoardExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface EmployeeDocumentBoardReportRequest {
  employee_ids?: string[];
  doc_type?: string;
  expiry_date_from?: string;
  expiry_date_to?: string;
  search?: string;
}

export interface EmployeeDocumentBoardReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** GET /employee-contracts — EmployeeContractBoardListItem. */
export interface EmployeeContractBoardListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  line?: RefDTO;
  plant?: RefDTO;
  position?: RefDTO;
  contract_type?: RefDTO;
  contract_from: string;
  contract_to?: string;
  duration: number;
  status: string;
  basic_salary: number;
}

export interface EmployeeContractBoardListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  contract_type_id?: string;
  contract_from_from?: string;
  contract_from_to?: string;
  contract_to_from?: string;
  contract_to_to?: string;
}

export interface EmployeeContractBoardExportRequest {
  reason_code: string;
  employee_ids?: string[];
  status?: string;
  contract_type_id?: string;
  contract_from_from?: string;
  contract_from_to?: string;
  contract_to_from?: string;
  contract_to_to?: string;
  search?: string;
  format?: "xlsx" | "csv";
}

export interface EmployeeContractBoardExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface EmployeeContractBoardReportRequest {
  employee_ids?: string[];
  status?: string;
  contract_type_id?: string;
  contract_from_from?: string;
  contract_from_to?: string;
  contract_to_from?: string;
  contract_to_to?: string;
  search?: string;
}

export interface EmployeeContractBoardReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** GET /unions — api/v1/workforce/position_compensation.go UnionListItem. */
export interface UnionMasterDTO {
  id: string;
  name: string;
  other_name?: string;
  local_no?: string;
  contribute_fee?: number;
}

/** GET /employees/:id/unions — EmployeeUnionItem. */
export interface EmployeeUnionMembershipDTO {
  id: string;
  union?: RefDTO;
  date_of_joined?: string;
  is_active: boolean;
}

export interface CreateEmployeeUnionRequest {
  union_id: string;
  date_of_joined?: string;
}

export interface PatchEmployeeUnionRequest {
  is_active: boolean;
}

/** GET /employee-unions — EmployeeUnionBoardListItem. */
export interface EmployeeUnionBoardListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  plant?: RefDTO;
  union?: RefDTO;
  local_no?: string;
  date_of_joined?: string;
  is_active: boolean;
  contribute_fee?: number;
}

export interface EmployeeUnionBoardListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  union_id?: string;
  date_of_joined_from?: string;
  date_of_joined_to?: string;
  include_inactive?: boolean;
}

export interface EmployeeUnionBoardExportRequest {
  reason_code: string;
  employee_ids?: string[];
  union_id?: string;
  date_of_joined_from?: string;
  date_of_joined_to?: string;
  include_inactive?: boolean;
  search?: string;
  format?: "xlsx" | "csv";
}

export interface EmployeeUnionBoardExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface EmployeeUnionBoardReportRequest {
  employee_ids?: string[];
  union_id?: string;
  date_of_joined_from?: string;
  date_of_joined_to?: string;
  include_inactive?: boolean;
  search?: string;
}

export interface EmployeeUnionBoardReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** GET /employee-family — EmployeeFamilyBoardListItem. */
export interface EmployeeFamilyBoardListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  department?: RefDTO;
  plant?: RefDTO;
  family_type: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD";
  name: string;
  other_name?: string;
  date_of_birth?: string;
  age?: number;
  is_living_together: boolean;
  is_tax_dependent: boolean;
  tax_dependent_max_age: number;
  exceeds_age_cutoff: boolean;
}

export interface EmployeeFamilyBoardListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  family_type?: string;
  tax_dependent?: string;
  age_min?: number;
  age_max?: number;
  under_cutoff?: boolean;
  exceeds_cutoff_only?: boolean;
}

export interface PlantChildTaxDependentSettingDTO {
  plant_id: string;
  max_age: number;
}

export interface PlantChildTaxDependentPutPayload {
  max_age: number;
}

/** GET /position-compensation — api/v1/workforce/position_compensation_board.go's PositionCompensationBoardListItem. */
export interface PositionCompensationBoardListItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  preferred_name?: string;
  employee_status: string;
  department?: RefDTO;
  plant?: RefDTO;
  valid_from: string;
  valid_to?: string;
  position?: RefDTO;
  grade?: RefDTO;
  skill?: RefDTO;
  basic_wage_monthly: number;
  overtime_basic_wage_monthly: number;
  position_bonus?: number;
  skill_bonus?: number;
  currency?: string;
  change_reason: string;
  is_current: boolean;
}

export interface PositionCompensationBoardListQuery {
  page?: number;
  page_size?: number;
  search?: string;
  position_id?: string;
  grade_id?: string;
  skill_id?: string;
  effective_date_from?: string;
  effective_date_to?: string;
  current_only?: boolean;
}

export interface PositionCompensationBoardExportRequest {
  reason_code: string;
  employee_ids?: string[];
  position_id?: string;
  grade_id?: string;
  skill_id?: string;
  effective_date_from?: string;
  effective_date_to?: string;
  current_only?: boolean;
  format?: "xlsx" | "csv";
}

export interface PositionCompensationBoardExportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

export interface PositionCompensationBoardReportRequest {
  employee_ids?: string[];
  position_id?: string;
  grade_id?: string;
  skill_id?: string;
  effective_date_from?: string;
  effective_date_to?: string;
  current_only?: boolean;
}

export interface PositionCompensationBoardReportResponse {
  url: string;
  expires_in_seconds: number;
  row_count: number;
}

/** PATCH /employees/:id — api/v1/workforce/employees.go's EmployeePatchReq. All fields, including
 *  change_reason, are optional; only fields present in the payload get updated (setIfPresent). */
export interface EmployeePatchRequest {
  full_name?: string;
  preferred_name?: string;
  gender?: string;
  blood_type?: string;
  nationality_id?: string;
  marital_status?: string;
  nssf_no?: string;
  mobile_primary?: string;
  mobile_secondary?: string;
  emergency_contact_name?: string;
  emergency_contact_mobile?: string;
  emergency_contact_relationship?: string;
  is_non_expat?: boolean;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  labor_book_no?: string;
  pay_frequency?: "MONTHLY" | "WEEKLY" | "BIWEEKLY";
  currency?: string;
  reports_to_id?: string;
  hazardous_duty_flag?: boolean;
  change_reason?: string;
}

export interface NationalityItem {
  id: string;
  name: string;
  iso_code: string;
  is_non_expat: boolean;
}

/** POST /employees/:id/photo (multipart) — api/v1/workforce/employee_photo.go's
 *  EmployeePhotoUploadReq. Stores the uploaded image's object key as employees.photo_url. */
export interface EmployeePhotoUploadResponse {
  id: string;
}

/** GET /employees/:id/photo — api/v1/workforce/employee_photo.go's EmployeePhotoRes. A presigned
 *  URL capped at 30s (§8) — must be refetched to stay usable, never cached long-term. */
export interface EmployeePhotoResponse {
  url: string;
  expires_in: number;
}

/** POST /employees/:id/positions — api/v1/workforce/position_compensation.go's PositionHistoryCreateReq. */
export interface CreatePositionChangeRequest {
  valid_from: string;
  plant_id: string;
  department_id: string;
  line_id?: string;
  shift_id?: string;
  grade_id?: string;
  position_id?: string;
  skill_id?: string;
  reports_to_id?: string;
  basic_wage_monthly?: number;
  overtime_basic_wage_monthly?: number;
  position_bonus?: number;
  skill_bonus?: number;
  change_reason: string;
}

export interface CreateBankAccountRequest {
  account_holder: string;
  bank_name: string;
  account_no: string;
  ifsc_code?: string;
  swift_code?: string;
  account_type?: string;
  split_pct: number;
  is_primary: boolean;
}

export interface PatchBankAccountRequest {
  split_pct?: number;
  is_primary?: boolean;
  is_active?: boolean;
}

/**
 * §4.2 has no `GET /settings/profile-settings` (tenant national-id-length/age/wage-ceiling/
 * contract-end-pattern policy) and no `POST /employees/:id/erase-pii` route — both were built in
 * Phase 6 against mocks with no backend counterpart at all (not just an unbuilt stub — the real
 * §4.2 route table and backend/internal/consts/rbac.go's RoutePermissions simply have no entry for
 * either). Kept as a typed shape here so the UI that reads it (with graceful `?? fallback` defaults)
 * keeps compiling; the fetch functions in employees.ts short-circuit with a clear error instead of
 * making a network call. Flagged as a genuine backend contract gap, not a frontend bug — see the
 * Phase 7 todo notes.
 */
export interface TenantSettingsDTO {
  national_id_length_restriction: number;
  age_restriction: number;
  max_basic_wage_monthly: number;
  contract_end_pattern: "NORMAL" | "ROUND_DOWN_MONTH_END" | "DAY_THRESHOLD_SPLIT";
}

/**
 * POST /api/v1/auth/login|refresh|logout — api/v1/auth/auth.go. A sibling route group to
 * /api/v1/workforce, not part of it (see that package's doc comment for why it exists outside
 * MOD-01's own §4 contract) — src/lib/api/auth.ts calls these with an explicit baseUrl override
 * rather than the workforce-prefixed apiFetch default.
 */
export interface LoginRequest {
  tenant_slug: string;
  email: string;
  password: string;
}

/** POST /api/v1/auth/orgs — the pre-auth "which org(s) does this email belong to" lookup the
 *  login form uses to auto-fill tenant_slug (single match) or prompt a choice (multiple), instead
 *  of asking the user to type it. */
export interface ResolveOrgsRequest {
  email: string;
}

export interface OrgSummary {
  slug: string;
  name: string;
}

export interface ResolveOrgsResponse {
  orgs: OrgSummary[];
}

export interface LoginResponseUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  tenant_id: string;
  employee_id?: string;
  preferred_language?: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: LoginResponseUser;
}

export interface RefreshResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

/**
 * Settings Module payroll-policy DTOs — mirrored 1:1 from the real Go structs in
 * backend/api/v1/settings/settings.go (landed, todos/Settings_Module_backend.md).
 */

export interface AnnualLeavePaymentSettingDTO {
  policy_type: "NONE" | "WITH_CONTRACT_SEVERANCE" | "ANNIVERSARY" | "FIXED_MONTH";
  fixed_month?: number | null;
  anniversary_interval_months?: number | null;
  payout_rate_basis: "BASIC_WAGE" | "AVERAGE_SEVERANCE_BASE" | "AVERAGE_12M_PAYROLL";
  used_leave_rate_basis: "BASIC_WAGE" | "AVERAGE_SEVERANCE_BASE" | "AVERAGE_12M_PAYROLL";
  termination_rate_basis: "BASIC_WAGE" | "AVERAGE_SEVERANCE_BASE" | "AVERAGE_12M_PAYROLL";
  avg12m_include_meal_allowance: boolean;
  avg12m_include_contract_severance: boolean;
  avg12m_include_maternity_payment: boolean;
  updated_at?: string;
}

export interface AnnualLeaveEntitleTierDTO {
  id: string;
  start_year: number;
  annual_leave_amount_per_year: number;
  created_at: string;
}

export interface SeniorityBonusTierDTO {
  id: string;
  seniority_start_year: number;
  seniority_bonus_per_month: number;
  created_at: string;
}

export interface SalaryTaxBracketDTO {
  id: string;
  start_amount: number;
  rate_by_percentage: number;
  deduction_allowance: number;
  created_at: string;
}

export interface MaternityLeavePaymentSettingDTO {
  is_separated: boolean;
  min_seniority_years: number;
  payment_multiplier: number;
  avg12m_include_meal_allowance: boolean;
  avg12m_include_lunch_allowance: boolean;
  avg12m_include_annual_leave_payment: boolean;
  avg12m_include_contract_severance: boolean;
  avg12m_include_seniority_payment: boolean;
  updated_at?: string;
}

export interface ContractSeveranceSettingDTO {
  is_separate: boolean;
  last_salary_included: boolean;
  probation_severance_enabled: boolean;
  contract_severance_enabled: boolean;
  include_termination_payment: boolean;
  separated_meal_allowance_included: boolean;
  separated_lunch_allowance_included: boolean;
  separated_annual_leave_included: boolean;
  separated_maternity_leave_included: boolean;
  updated_at?: string;
}

export interface SeniorityPaymentSettingDTO {
  seniority_payment_day_per_semester: number;
  minimum_working_days_threshold: number;
  is_separated: boolean;
  separated_seniority_included: boolean;
  separated_wage_included: boolean;
  separated_bonus_included: boolean;
  separated_allowance_included: boolean;
  updated_at?: string;
}

export interface ProfileSettingDTO {
  age_restriction?: number;
  national_id_length_restriction?: number;
  nssf_id_length_restriction?: number;
  max_basic_wage_monthly?: number;
  contract_end_pattern?: "NORMAL" | "ROUND_DOWN_MONTH_END" | "DAY_THRESHOLD_SPLIT";
  contract_end_day_threshold?: number;
  contract_expiry_alert_days?: number;
  auto_promote_basic_wage_monthly?: boolean;
  updated_at?: string;
}

export interface AttendanceSettingDTO {
  flexible_shift?: boolean;
  compliance_flag_normal_day?: boolean;
  compliance_flag_sunday?: boolean;
  compliance_flag_holiday?: boolean;
  employee_accommodations_can_calculate_overtime?: boolean;
  second_day_becomes_first_if_month_starts_on_day_off_or_holiday?: boolean;
  auto_clear_attendance_log_after_download?: boolean;
  allowance_employee_used_annual_leave_over_annual_leave_balance?: boolean;
  updated_at?: string;
}

export interface MealAllowancePaymentSettingDTO {
  is_separated: boolean;
  ot_meal_included: boolean;
  updated_at?: string;
}

export interface LunchAllowancePaymentSettingDTO {
  is_separated: boolean;
  eligibility_basis: "ALWAYS" | "NORMAL_HOURS_MIN" | "FULL_SHIFT_ONLY";
  minimum_normal_hours?: number | null;
  updated_at?: string;
}

export interface ExceedOvertimePaymentSettingDTO {
  is_separated: boolean;
  ot_meal_allowance_per_hour_riel: number;
  updated_at?: string;
}

export interface OrgChartSupervisorDTO {
  id: string;
  emp_code: string;
  first_name: string;
  last_name: string;
  job_title?: string;
  photo_url?: string;
}

export interface OrgChartLineDTO {
  id: string;
  code: string;
  name: string;
  section?: string;
  display_order_no: number;
  is_active: boolean;
  supervisor?: OrgChartSupervisorDTO | null;
}

export interface OrgChartDepartmentDTO {
  id: string;
  code: string;
  name: string;
  plant_id: string;
  parent_department_id?: string;
  authorized_headcount?: number;
  display_order_no: number;
  is_active: boolean;
  supervisor?: OrgChartSupervisorDTO | null;
  lines?: OrgChartLineDTO[];
  children?: OrgChartDepartmentDTO[];
}

export interface OrgChartPlantDTO {
  id: string;
  code: string;
  name: string;
  address?: string;
  timezone?: string;
  is_active: boolean;
  supervisor?: OrgChartSupervisorDTO | null;
  departments: OrgChartDepartmentDTO[];
}

// --- Contract Stage Setting & Evaluation System ---

export interface EmploymentContractStageSettingDTO {
  probation_duration_months: number;
  fdc_renewal_duration_months: number;
  fdc_cumulative_cap_months: number;
  fdc_bridge_duration_months: number;
  auto_convert_to_permanent_at_cap: boolean;
  probation_contract_type_id?: string;
  fdc_contract_type_id?: string;
  permanent_contract_type_id?: string;
  updated_at?: string;
}

export interface ContractNextSuggestionDTO {
  employee_id: string;
  emp_code: string;
  full_name: string;
  join_date: string;
  cumulative_months_tenure: number;
  current_contract_type?: RefDTO;
  current_contract_from: string;
  current_contract_to: string;
  suggested_contract_type?: RefDTO;
  suggested_duration_months: number;
  suggested_contract_from: string;
  suggested_contract_to: string;
  is_udc_cap_reached: boolean;
  suggested_basic_salary: number;
  recommendation_reason: string;
}

export interface ContractExpiringItemDTO {
  employee_id: string;
  emp_code: string;
  full_name: string;
  plant?: RefDTO;
  department?: RefDTO;
  line?: RefDTO;
  position?: RefDTO;
  current_contract_id: string;
  contract_type?: RefDTO;
  contract_from: string;
  contract_to: string;
  days_remaining: number;
  urgency_tier: "URGENT_15" | "SOON_30" | "NORMAL_45" | "UPCOMING_60";
  basic_salary: number;
  evaluation_id?: string;
  evaluation_status?: string;
  is_udc_cap_reached: boolean;
}

export interface ContractEvaluationItemDTO {
  id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  plant?: RefDTO;
  department?: RefDTO;
  line?: RefDTO;
  position?: RefDTO;
  current_contract_id: string;
  current_contract_type?: RefDTO;
  current_contract_from: string;
  current_contract_to: string;
  status:
    | "PENDING_EVALUATION"
    | "SUPERVISOR_EVALUATED"
    | "MGMT_APPROVED"
    | "MGMT_REJECTED"
    | "PENDING_WORKER_ACCEPTANCE"
    | "WORKER_ACCEPTED"
    | "WORKER_DECLINED"
    | "COMPLETED_RENEWED"
    | "COMPLETED_ENDED";
  suggested_contract_type?: RefDTO;
  suggested_duration_months: number;
  suggested_contract_from: string;
  suggested_contract_to: string;
  is_udc_cap_reached: boolean;
  attendance_rate?: number;
  disciplinary_count: number;
  supervisor_score?: number;
  supervisor_recommendation?: "RENEW" | "RENEW_WITH_PROMOTION" | "END";
  supervisor_notes?: string;
  evaluated_by?: string;
  evaluated_at?: string;
  mgmt_decision?: "APPROVE_RENEWAL" | "AUTO_UDC" | "TERMINATE";
  proposed_basic_salary?: number;
  proposed_duration_months?: number;
  proposed_start_date?: string;
  proposed_end_date?: string;
  worker_decision?: "ACCEPTED" | "DECLINED";
  worker_decision_at?: string;
  created_at: string;
  updated_at: string;
}

export interface BatchRenewItemRequest {
  employee_id: string;
  current_contract_id: string;
  target_contract_type_id?: string;
  duration_months?: number;
  new_basic_salary?: number;
  start_date: string;
  end_date?: string;
}

export interface ContractBatchRenewRequest {
  items: BatchRenewItemRequest[];
  change_reason: string;
  evaluation_ids?: string[];
}

export interface ContractBatchRenewResponse {
  renewed_count: number;
  udc_converted: number;
  fdc_renewed: number;
  renewed_ids: string[];
}

export interface ContractEvaluationSupervisorScoreRequest {
  supervisor_score: number;
  supervisor_recommendation: "RENEW" | "RENEW_WITH_PROMOTION" | "END";
  supervisor_notes?: string;
  attendance_rate?: number;
}

export interface ContractEvaluationMgmtDecisionRequest {
  mgmt_decision: "APPROVE_RENEWAL" | "AUTO_UDC" | "TERMINATE";
  proposed_contract_type_id?: string;
  proposed_duration_months?: number;
  proposed_basic_salary: number;
  proposed_start_date: string;
  proposed_end_date?: string;
  direct_execute?: boolean;
}

export interface ContractWorkerDecisionRequest {
  decision: "ACCEPTED" | "DECLINED";
  signature_data?: string;
}

// --- User Profile & Table Column Settings ---
export interface UserTableSettingDTO {
  table_key: string;
  visible_columns: string[];
  hidden_columns: string[];
  column_order: string[];
  page_size: number;
  updated_at?: string;
}

export interface SaveUserTableSettingRequest {
  table_key: string;
  visible_columns: string[];
  hidden_columns: string[];
  column_order: string[];
  page_size?: number;
}

// --- User Profile & Preferences (/users/me) ---
// Self-service profile + preferences for the authenticated user. `rows_per_page` is a single
// global preference that seeds every table (replacing the per-table user-setting's page_size as
// the paging source of truth). `has_avatar` gates whether /users/me/avatar has anything to presign.
export interface UserProfileDTO {
  id: string;
  email: string;
  full_name: string;
  role: string;
  preferred_language: string;
  rows_per_page: number;
  has_avatar: boolean;
}

// Partial update — only the fields the client sends are written (undefined = leave unchanged).
// Mirrors the backend UserMePatchReq pointer-field semantics.
export interface UpdateUserProfileRequest {
  full_name?: string;
  preferred_language?: string;
  rows_per_page?: number;
}

export interface UserAvatarUrlDTO {
  url: string;
  expires_in: number;
}

// --- In-App Notifications & Role Routing ---
export interface NotificationItemDTO {
  id: string;
  recipient_user_id: string;
  event_name: string;
  title: string;
  body: string;
  aggregate_id?: string;
  actor_user_id?: string;
  read_at?: string;
  created_at: string;
}

export interface NotificationListResponse {
  items: NotificationItemDTO[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
}

export interface NotificationRuleItemDTO {
  id?: string;
  event_name: string;
  role: string;
  is_active: boolean;
  updated_at?: string;
  updated_by?: string;
}

export interface NotificationRulesResponse {
  rules: NotificationRuleItemDTO[];
  available_events: string[];
  available_roles: string[];
}

export interface SaveNotificationRulesRequest {
  rules: Array<{
    event_name: string;
    role: string;
    is_active: boolean;
  }>;
}

export interface PlantNotificationTimingItemDTO {
  notification_type: string;
  timing_mode: "IMMEDIATE" | "DAYS_BEFORE";
  days_before?: number;
}

export interface PlantNotificationRuleItemDTO {
  id?: string;
  notification_type: string;
  role: string;
  is_active: boolean;
  updated_at?: string;
  updated_by?: string;
}

export interface PlantNotificationRulesResponse {
  plant_id: string;
  timing: PlantNotificationTimingItemDTO[];
  rules: PlantNotificationRuleItemDTO[];
  available_types: string[];
  available_roles: string[];
}

export interface SavePlantNotificationRulesRequest {
  timing: Array<{
    notification_type: string;
    timing_mode: "IMMEDIATE" | "DAYS_BEFORE";
    days_before?: number | null;
  }>;
  rules: Array<{
    notification_type: string;
    role: string;
    is_active: boolean;
  }>;
}

export interface NotificationSummaryItemDTO {
  notification_type: string;
  label: string;
  count: number;
  deep_link_path: string;
  deep_link_query?: string;
}

export interface NotificationSummaryResponse {
  items: NotificationSummaryItemDTO[];
}

export type TemplateType =
  | "CONTRACT"
  | "TERMINATION_LETTER"
  | "DISCIPLINARY"
  | "CONTRACT_EVALUATION"
  | "EMPLOYEE_LIST"
  | "EMPLOYEE_ID_CARD"
  | "LABOR_MINISTRY_CERTIFICATION"
  | "NSSF_FORM"
  | "POSITION_COMPENSATION_REPORT"
  | "TRANSFER_REPORT"
  | "TERMINATION_REPORT"
  | "POSITION_COMPENSATION_EXPORT"
  | "TRANSFER_EXPORT"
  | "TERMINATION_EXPORT"
  | "DISCIPLINARY_BOARD_REPORT"
  | "DISCIPLINARY_BOARD_EXPORT"
  | "EMPLOYEE_UNION_REPORT"
  | "EMPLOYEE_UNION_EXPORT"
  | "EMPLOYEE_DOCUMENT_REPORT"
  | "EMPLOYEE_DOCUMENT_EXPORT"
  | "EMPLOYEE_CONTRACT_REPORT"
  | "EMPLOYEE_CONTRACT_EXPORT"
  | "TRAINING_REPORT";

export interface EmployeeExportReq {
  reason_code: string;
  employee_ids?: string[];
  plant_id?: string;
  department_id?: string;
  employee_status?: string;
  format?: "xlsx" | "csv";
}

export interface EmployeeExportRes {
  url: string;
  expires_in: number;
  row_count: number;
}

// A CONTRACT-type template is a standalone document, not tied to any employment contract type at
// upload time — which template a contract type's Print action uses is configured the other way
// around, via EmploymentContractItemDTO.template_id (ContractFormModal's "Print Template" picker).
export interface TemplateDTO {
  id: string;
  name: string;
  other_name?: string;
  type: TemplateType;
  termination_type?: string; // set when type = TERMINATION_LETTER
  has_pdf: boolean;
  overridden_by_admin: boolean;
  uploaded_at: string;
  updated_at: string;
  tenant_id?: string; // admin (cross-tenant) list only
  tenant_name?: string; // admin (cross-tenant) list only
}

export interface TemplateUploadReq {
  name: string;
  other_name?: string;
  type: TemplateType;
  termination_type?: string; // required when type = TERMINATION_LETTER
  file: File;
}

// AdminTemplateOverrideReq (SYSTEM_ADMIN only) replaces a specific tenant's current template
// file — the target row's type/termination_type "slot" (TERMINATION_LETTER only — a CONTRACT
// template has none) is fixed by `id` and can't be changed here, unlike a tenant's own re-upload.
export interface TemplateOverrideReq {
  name?: string;
  other_name?: string;
  file: File;
}

// TemplateReplaceFileReq replaces an existing template's file content in place — same row, same
// id, no new-row/version semantics. Contrast TemplateUploadReq, which always creates a new row.
export interface TemplateReplaceFileReq {
  name?: string;
  other_name?: string;
  file: File;
}

// --- MOD-02 Roster & Shift Management Types ---

export interface ShiftTypeItemDTO {
  id: string;
  shift_id: string;
  code: string;
  name: string;
  other_name?: string;
  day_of_week?: number;
  start_time?: string;
  end_time?: string;
  night_shift_start?: string;
  overtime_1_5x_start?: string;
  overtime_2x_start?: string;
  late_grace_minutes: number;
  early_leave_grace_minutes: number;
  shift_premium: number;
  is_ot_eligible: boolean;
  color_hex: string;
  is_active: boolean;
}

export interface ShiftTypeCreateReq {
  shift_id: string;
  code: string;
  name: string;
  other_name?: string;
  day_of_week?: number;
  start_time?: string;
  end_time?: string;
  night_shift_start?: string;
  overtime_1_5x_start?: string;
  overtime_2x_start?: string;
  late_grace_minutes?: number;
  early_leave_grace_minutes?: number;
  shift_premium?: number;
  is_ot_eligible?: boolean;
  color_hex?: string;
}

export interface DayShiftInfoDTO {
  entry_id?: string;
  shift_code: string;
  shift_name: string;
  color_hex: string;
  status: "DRAFT" | "PUBLISHED" | "LOCKED" | string;
  ot_hours: number;
  is_night: boolean;
  is_off: boolean;
}

export interface EmployeeRosterRowDTO {
  employee_id: string;
  emp_code: string;
  full_name: string;
  department_name: string;
  position_name: string;
  shifts: Record<string, DayShiftInfoDTO>;
  weekly_ot_used: number;
  monthly_ot_used: number;
  constraints_ok: boolean;
}

export interface RosterGridResponse {
  date_from: string;
  date_to: string;
  employees: EmployeeRosterRowDTO[];
  total_count: number;
  page: number;
  page_size: number;
}

export interface RosterGridQueryParams {
  department_id?: string;
  plant_id?: string;
  date_from: string;
  date_to: string;
  shift_type?: string;
  status?: string;
  employee_id?: string;
  page?: number;
  page_size?: number;
}

export interface RosterEntryCreateReq {
  employee_id: string;
  shift_date: string;
  shift_type_id: string;
  ot_hours?: number;
  ot_reason?: string;
  allow_night_streak_override?: boolean;
}

export interface RosterEntryPutReq {
  id: string;
  shift_type_id: string;
  ot_hours?: number;
  ot_reason?: string;
  allow_night_streak_override?: boolean;
}

export interface RosterBulkAssignReq {
  employee_ids: string[];
  date_from: string;
  date_to: string;
  shift_type_id: string;
  off_day_of_week?: number;
  alternate_shift_type_id?: string;
  allow_night_streak_override?: boolean;
}

export interface RosterPublishReq {
  department_id?: string;
  plant_id?: string;
  employee_ids?: string[];
  date_from: string;
  date_to: string;
}

export interface RosterConflictDTO {
  type: "CBA_VIOLATION" | "UNDERSTAFFED" | "UNASSIGNED" | string;
  employee_id?: string;
  emp_code?: string;
  full_name?: string;
  date: string;
  rule_code?: string;
  severity: "HARD" | "WARNING";
  description: string;
}

export interface RosterConflictsResponse {
  conflicts: RosterConflictDTO[];
}

export interface OTRequestItemDTO {
  entry_id: string;
  employee_id: string;
  emp_code: string;
  full_name: string;
  department_name: string;
  shift_date: string;
  shift_code: string;
  ot_hours: number;
  ot_reason: string;
  weekly_ot_used: number;
  monthly_ot_used: number;
  status: string;
}

export interface SwapItemDTO {
  id: string;
  requester_id: string;
  requester_name: string;
  target_id?: string;
  target_name?: string;
  requester_date: string;
  target_date: string;
  requester_shift_id: string;
  requester_shift_code: string;
  target_shift_id: string;
  target_shift_code: string;
  reason: string;
  status: string;
  created_at: string;
}

export interface HolidayItemDTO {
  id: string;
  holiday_from: string;
  holiday_to: string;
  name: string;
  other_name?: string;
  holiday_type: "NATIONAL" | "COMPANY" | "OPTIONAL" | string;
  applies_to_all: boolean;
  plant_ids?: string[];
}

