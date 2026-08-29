import { Employee } from "@/types/workforce";
import { ApiError, apiFetch } from "./client";
import {
  mapAuditLogEntry,
  mapBankAccount,
  mapCodeHistory,
  mapContractHistory,
  mapDisciplinaryDetail,
  mapDisciplinaryListItem,
  mapDocument,
  mapEmployeeDetail,
  mapEmployeeListItem,
  mapPositionHistory,
} from "./mappers";
import {
  AssignPaymentSettingRequest,
  AuditLogItemDTO,
  BankAccountItemDTO,
  BulkImportStatusDTO,
  CodeHistoryItemDTO,
  ContractHistoryCreateRequest,
  ContractHistoryItemDTO,
  ContractPrintDTO,
  ContractsPrintMergedDTO,
  CreateBankAccountRequest,
  CreateDisciplinaryRecordRequest,
  CreateEmployeeRequest,
  CreatePositionChangeRequest,
  DepartmentCreateRequest,
  DepartmentTreeNodeDTO,
  DepartmentUpdateRequest,
  DisciplinaryDetailDTO,
  DisciplinaryListItemDTO,
  DisciplinaryPatchReq,
  DocumentDetectDTO,
  DocumentItemDTO,
  DocumentUploadDTO,
  DuplicateListItemDTO,
  EmployeeCodeConfigDTO,
  EmployeeDetailDTO,
  EmployeeExportReq,
  EmployeeExportRes,
  EmployeeListItemDTO,
  EmployeeListQuery,
  EmployeePatchRequest,
  EmployeePaymentSettingItemDTO,
  EmployeeFamilyMemberDTO,
  CreateFamilyMemberRequest,
  PatchFamilyMemberRequest,
  EmployeeJobHistoryDTO,
  CreateJobHistoryRequest,
  PatchJobHistoryRequest,
  EmploymentContractItemDTO,
  EmploymentContractCreateReq,
  EmployeePhotoResponse,
  EmployeePhotoUploadResponse,
  HeadcountRowDTO,
  NationalityItem,
  OrgChartPlantDTO,
  OrgChartSupervisorDTO,
  PaginatedDTO,
  PatchBankAccountRequest,
  PaymentSettingCatalogItemDTO,
  PaymentSettingCreateRequest,
  PlantListItemDTO,
  PositionHistoryItemDTO,
  ReinstateEmployeeRequest,
  ReportPrintDTO,
  RefDTO,
  TerminateEmployeeRequest,
} from "./types";

export interface EmployeeListResult {
  employees: Employee[];
  meta: PaginatedDTO<EmployeeListItemDTO>["meta"];
}

export async function fetchEmployees(query: EmployeeListQuery): Promise<EmployeeListResult> {
  const result = await apiFetch<PaginatedDTO<EmployeeListItemDTO>>("/employees", { query });
  return { employees: (result.data ?? []).map(mapEmployeeListItem), meta: result.meta };
}

export async function fetchEmployeeCount(query: Pick<EmployeeListQuery, "employee_status" | "search">): Promise<number> {
  const result = await apiFetch<PaginatedDTO<EmployeeListItemDTO>>("/employees", {
    query: { ...query, page: 1, page_size: 1, fields: "id" },
  });
  return result.meta.total;
}

/**
 * GET /employees/next-code — a non-authoritative preview of what the backend's counter-based
 * generator (internal/logic/workforce/empcode.go's Generate) would assign right now. Do not derive
 * this from employeeCount + 1 client-side again: the real counter (employee_code_counters) only
 * ever increments and never tracks the active employee count, so any employee ever archived/
 * removed makes employeeCount undercount and the guessed preview collides with an already-issued
 * code — confirmed live (a user saw "EMP-00056", already taken, then got "EMP-00057" on save).
 */
export async function fetchEmployeeCodePreview(lineId?: string): Promise<string> {
  const res = await apiFetch<{ emp_code: string }>("/employees/next-code", {
    query: lineId ? { line_id: lineId } : undefined,
  });
  return res.emp_code;
}

export async function fetchEmployee(id: string): Promise<Employee> {
  const dto = await apiFetch<EmployeeDetailDTO>(`/employees/${id}`);
  return mapEmployeeDetail(dto);
}

export async function createEmployee(payload: CreateEmployeeRequest): Promise<{ id: string; empCode: string }> {
  const res = await apiFetch<{ id: string; emp_code: string }>("/employees", { method: "POST", body: payload });
  return { id: res.id, empCode: res.emp_code };
}

export async function createDisciplinaryRecord(employeeId: string, payload: CreateDisciplinaryRecordRequest) {
  return await apiFetch<{ id: string; reference_no: string; escalation_flagged: boolean }>(
    `/employees/${employeeId}/disciplinary-records`,
    { method: "POST", body: payload }
  );
}

export async function fetchDisciplinaryRecords(employeeId: string) {
  const res = await apiFetch<{ data: DisciplinaryListItemDTO[]; escalation_flagged: boolean }>(
    `/employees/${employeeId}/disciplinary-records`
  );
  return { records: (res.data ?? []).map(mapDisciplinaryListItem), escalationFlagged: res.escalation_flagged };
}

export async function fetchDisciplinaryRecordDetail(employeeId: string, recordId: string) {
  const dto = await apiFetch<DisciplinaryDetailDTO>(`/employees/${employeeId}/disciplinary-records/${recordId}`);
  return mapDisciplinaryDetail(dto);
}

export async function terminateEmployee(employeeId: string, payload: TerminateEmployeeRequest): Promise<{ status: string }> {
  const res = await apiFetch<{ id: string; employee_status: string }>(`/employees/${employeeId}/terminate`, {
    method: "POST",
    body: payload,
  });
  return { status: res.employee_status };
}

export async function reinstateEmployee(employeeId: string, payload: ReinstateEmployeeRequest): Promise<{ status: string }> {
  const res = await apiFetch<{ id: string; employee_status: string }>(`/employees/${employeeId}/reinstate`, {
    method: "POST",
    body: payload,
  });
  return { status: res.employee_status };
}

export async function patchEmployee(employeeId: string, payload: EmployeePatchRequest): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}`, { method: "PATCH", body: payload });
}

// Backfill the employee's national_id from a confirmed NATIONAL_ID document upload. The backend
// refuses to overwrite an existing national_id (blank-only), so this only fills a missing PII value.
export async function patchEmployeeNationalId(employeeId: string, nationalId: string, changeReason?: string): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/national-id`, {
    method: "PATCH",
    body: { national_id: nationalId, change_reason: changeReason },
  });
}

export async function patchDisciplinaryRecord(employeeId: string, recordId: string, payload: DisciplinaryPatchReq): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/disciplinary-records/${recordId}`, { method: "PATCH", body: payload });
}

export async function approveDisciplinaryRecord(employeeId: string, recordId: string): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/disciplinary-records/${recordId}/approve`, { method: "PATCH" });
}

export async function uploadDisciplinaryScan(
  employeeId: string,
  recordId: string,
  file: File,
  docCategory?: "DAMAGE_PHOTO" | "SIGNED_ACKNOWLEDGEMENT" | "OTHER"
): Promise<{ docId: string }> {
  const form = new FormData();
  form.append("file", file);
  if (docCategory) form.append("doc_category", docCategory);
  const res = await apiFetch<{ doc_id: string }>(`/employees/${employeeId}/disciplinary-records/${recordId}/scan`, {
    method: "POST",
    body: form,
    rawBody: true,
  });
  return { docId: res.doc_id };
}

export async function fetchDisciplinaryScanDownloadUrl(
  employeeId: string,
  recordId: string,
  docId: string
): Promise<string> {
  const res = await apiFetch<{ url: string; expires_in_seconds: number }>(
    `/employees/${employeeId}/disciplinary-records/${recordId}/scan/${docId}/download`
  );
  return res.url;
}

export async function uploadEmployeePhoto(employeeId: string, file: File): Promise<EmployeePhotoUploadResponse> {
  const form = new FormData();
  form.append("file", file);
  return await apiFetch<EmployeePhotoUploadResponse>(`/employees/${employeeId}/photo`, {
    method: "POST",
    body: form,
    rawBody: true,
  });
}

export async function fetchEmployeePhotoUrl(employeeId: string): Promise<EmployeePhotoResponse> {
  return await apiFetch<EmployeePhotoResponse>(`/employees/${employeeId}/photo`);
}

export async function fetchNationalities(): Promise<NationalityItem[]> {
  const res = await apiFetch<{ data: NationalityItem[] }>("/nationalities");
  return res.data;
}

export async function fetchEmploymentContracts(): Promise<EmploymentContractItemDTO[]> {
  const res = await apiFetch<{ data: EmploymentContractItemDTO[] }>("/employment-contracts");
  return res.data;
}

export async function createEmploymentContract(
  payload: EmploymentContractCreateReq
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>("/employment-contracts", {
    method: "POST",
    body: payload,
  });
}

export async function patchEmploymentContract(
  id: string,
  payload: Partial<EmploymentContractCreateReq>
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employment-contracts/${id}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteEmploymentContract(
  id: string
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employment-contracts/${id}`, {
    method: "DELETE",
  });
}

export async function fetchEmployeeFamily(employeeId: string): Promise<EmployeeFamilyMemberDTO[]> {
  const res = await apiFetch<{ data: EmployeeFamilyMemberDTO[] }>(`/employees/${employeeId}/family`);
  return res.data;
}

export async function createEmployeeFamilyMember(
  employeeId: string,
  payload: CreateFamilyMemberRequest
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/family`, {
    method: "POST",
    body: payload,
  });
}

export async function patchEmployeeFamilyMember(
  employeeId: string,
  familyId: string,
  payload: PatchFamilyMemberRequest
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/family/${familyId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteEmployeeFamilyMember(
  employeeId: string,
  familyId: string
): Promise<void> {
  await apiFetch(`/employees/${employeeId}/family/${familyId}`, {
    method: "DELETE",
  });
}

export async function fetchEmployeeJobHistory(employeeId: string): Promise<EmployeeJobHistoryDTO[]> {
  const res = await apiFetch<{ data: EmployeeJobHistoryDTO[] }>(`/employees/${employeeId}/job-history`);
  return res.data;
}

export async function createEmployeeJobHistory(
  employeeId: string,
  payload: CreateJobHistoryRequest
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/job-history`, {
    method: "POST",
    body: payload,
  });
}

export async function patchEmployeeJobHistory(
  employeeId: string,
  jobHistoryId: string,
  payload: PatchJobHistoryRequest
): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/job-history/${jobHistoryId}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteEmployeeJobHistory(
  employeeId: string,
  jobHistoryId: string
): Promise<void> {
  await apiFetch(`/employees/${employeeId}/job-history/${jobHistoryId}`, {
    method: "DELETE",
  });
}

/**
 * §4.2 has no `POST /employees/:id/erase-pii` route (backend/internal/consts/rbac.go's
 * RoutePermissions has no entry for it either) — this was built in Phase 6 against a mock with no
 * real backend counterpart. Short-circuits with a clear error instead of a doomed network call so
 * the failure is instant and honestly labeled, not a generic "404 Not Found".
 */
export async function eraseEmployeePii(_employeeId: string, _reason: string): Promise<never> {
  throw new ApiError(
    "PII erasure has no backend endpoint yet — MOD-01 §4.2 lists no POST /employees/:id/erase-pii route (see backend/internal/consts/rbac.go's RoutePermissions, which has no entry for it either).",
    -1,
    501
  );
}

export async function createPositionChange(employeeId: string, payload: CreatePositionChangeRequest): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/positions`, { method: "POST", body: payload });
}

export async function fetchPositionHistory(employeeId: string) {
  const res = await apiFetch<{ data: PositionHistoryItemDTO[] }>(`/employees/${employeeId}/positions`);
  return (res.data ?? []).map(mapPositionHistory);
}

export async function fetchContractHistory(employeeId: string) {
  const res = await apiFetch<{ data: ContractHistoryItemDTO[] }>(`/employees/${employeeId}/contracts`);
  return (res.data ?? []).map(mapContractHistory);
}

export async function createContractHistory(employeeId: string, payload: ContractHistoryCreateRequest): Promise<{ id: string; contract_to?: string }> {
  return apiFetch<{ id: string; contract_to?: string }>(`/employees/${employeeId}/contracts`, { method: "POST", body: payload });
}

// When regenerate is true the backend re-runs the mailmerge/PDF conversion and overwrites the
// report attached to this contract (the Actions dropdown's "Last Contract Report" uses this so the
// report always reflects current data). When false/omitted and a report is already attached, the
// stored file is re-served from storage instead of regenerating — fast repeat previews.
export async function printContract(employeeId: string, contractId: string, regenerate = false): Promise<ContractPrintDTO> {
  const qs = regenerate ? "?regenerate=true" : "";
  return apiFetch<ContractPrintDTO>(`/employees/${employeeId}/contracts/${contractId}/print${qs}`);
}

export async function printContractsMerged(employeeIds: string[]): Promise<ContractsPrintMergedDTO> {
  return apiFetch<ContractsPrintMergedDTO>("/employees/contracts/print-merged", {
    method: "POST",
    body: { employee_ids: employeeIds },
  });
}

// --- Employee List Actions dropdown report generation (SelectedActionsDropdown.tsx) ---

export async function printEmployeeIdCards(employeeIds: string[]): Promise<ReportPrintDTO> {
  return apiFetch<ReportPrintDTO>("/employees/id-card/print", { method: "POST", body: { employee_ids: employeeIds } });
}

export async function printLaborMinistryCertification(employeeId: string): Promise<ReportPrintDTO> {
  return apiFetch<ReportPrintDTO>(`/employees/${employeeId}/labor-ministry-certification/print`, { method: "POST" });
}

export async function printNssfForm(employeeId: string): Promise<ReportPrintDTO> {
  return apiFetch<ReportPrintDTO>(`/employees/${employeeId}/nssf-form/print`, { method: "POST" });
}

export async function printDisciplinaryRecord(
  employeeId: string,
  recordId: string
): Promise<{ url: string; expires_in_seconds: number }> {
  return apiFetch<{ url: string; expires_in_seconds: number }>(
    `/employees/${employeeId}/disciplinary-records/${recordId}/print`,
    {
      method: "POST",
    }
  );
}


export async function fetchBankAccounts(employeeId: string, unmask = false) {
  const res = await apiFetch<{ data: BankAccountItemDTO[] }>(`/employees/${employeeId}/bank-accounts`, {
    query: { unmask: unmask || undefined },
  });
  // Go's `Data []BankAccountItem` (no omitempty) marshals as JSON `null`, not `[]`, when an
  // employee has zero rows — an unguarded `.map` on that crashes the tab, which is exactly what
  // happens for an employee with no bank accounts yet.
  return (res.data ?? []).map(mapBankAccount);
}

export async function createBankAccount(employeeId: string, payload: CreateBankAccountRequest): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/bank-accounts`, { method: "POST", body: payload });
}

// account_holder/bank_name/account_no are immutable once created (PATCH only accepts split_pct/is_primary/is_active
// per BankAccountPatchReq — position_compensation.go) — changing bank details means adding a new account and
// deactivating the old one, not editing one in place.
export async function patchBankAccount(employeeId: string, accountId: string, payload: PatchBankAccountRequest): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/bank-accounts/${accountId}`, { method: "PATCH", body: payload });
}

export async function fetchDocuments(employeeId: string) {
  const res = await apiFetch<{ data: DocumentItemDTO[] }>(`/employees/${employeeId}/documents`);
  return (res.data ?? []).map(mapDocument);
}

export async function fetchDocumentDownloadUrl(employeeId: string, docId: string) {
  return await apiFetch<{ url: string; expires_in_seconds: number }>(`/employees/${employeeId}/documents/${docId}/download`);
}

// Run OCR field detection on an uploaded file WITHOUT storing it — returns editable suggestions
// (doc no / issued / expiry) plus a 0..1 confidence per field. rawBody:true sends the FormData
// straight to fetch so the browser sets the multipart boundary (see client.ts apiFetch doc).
export async function detectDocument(employeeId: string, file: File, docType: string): Promise<DocumentDetectDTO> {
  const form = new FormData();
  form.append("file", file);
  if (docType) form.append("doc_type", docType);
  return await apiFetch<DocumentDetectDTO>(`/employees/${employeeId}/documents/detect`, {
    method: "POST",
    rawBody: true,
    body: form,
    // OCR can take several seconds on a large scan — give it headroom past the default 10s.
    timeoutMs: 30000,
  });
}

export interface UploadDocumentPayload {
  docType: string;
  docLabel: string;
  docNo?: string;
  issuedDate?: string;
  expiryDate?: string;
  file: File;
}

export async function uploadDocument(employeeId: string, payload: UploadDocumentPayload): Promise<DocumentUploadDTO> {
  const form = new FormData();
  form.append("doc_type", payload.docType || "NATIONAL_ID");
  form.append("doc_label", (payload.docLabel || payload.file.name).trim() || payload.file.name);
  if (payload.docNo) form.append("doc_no", payload.docNo);
  if (payload.issuedDate) form.append("issued_date", payload.issuedDate);
  if (payload.expiryDate) form.append("expiry_date", payload.expiryDate);
  form.append("file", payload.file);
  return await apiFetch<DocumentUploadDTO>(`/employees/${employeeId}/documents`, {
    method: "POST",
    rawBody: true,
    body: form,
    timeoutMs: 30000,
  });
}

export async function fetchCodeHistory(employeeId: string) {
  const res = await apiFetch<{ data: CodeHistoryItemDTO[] }>(`/employees/${employeeId}/code-history`);
  return (res.data ?? []).map(mapCodeHistory);
}

export interface EmployeeAuditLogQuery {
  action?: string;
  fromDate?: string;
  toDate?: string;
}

export async function fetchEmployeeAuditLog(employeeId: string, query?: EmployeeAuditLogQuery) {
  const res = await apiFetch<PaginatedDTO<AuditLogItemDTO> & { data: AuditLogItemDTO[] }>(`/employees/${employeeId}/audit-log`, {
    query: {
      page: 1,
      page_size: 100,
      action: query?.action,
      from_date: query?.fromDate,
      to_date: query?.toDate,
    },
  });
  return { entries: (res.data ?? []).map(mapAuditLogEntry), meta: res.meta };
}

export async function fetchEmployeeCodeConfig(): Promise<EmployeeCodeConfigDTO> {
  return await apiFetch<EmployeeCodeConfigDTO>("/settings/employee-code-config");
}

export async function fetchPaymentSettings(): Promise<PaymentSettingCatalogItemDTO[]> {
  const res = await apiFetch<{ data: PaymentSettingCatalogItemDTO[] }>("/payment-settings");
  return res.data;
}

export async function createPaymentSetting(payload: PaymentSettingCreateRequest): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>("/payment-settings", { method: "POST", body: payload });
}

export async function fetchEmployeePaymentSettings(employeeId: string) {
  const res = await apiFetch<{ data: EmployeePaymentSettingItemDTO[] }>(`/employees/${employeeId}/payment-settings`);
  return res.data;
}

export async function assignPaymentSetting(employeeId: string, payload: AssignPaymentSettingRequest): Promise<{ id: string }> {
  return await apiFetch<{ id: string }>(`/employees/${employeeId}/payment-settings`, { method: "POST", body: payload });
}

export async function fetchGlobalAuditLog(): Promise<{ entries: ReturnType<typeof mapAuditLogEntry>[]; meta: PaginatedDTO<AuditLogItemDTO>["meta"] }> {
  const result = await apiFetch<PaginatedDTO<AuditLogItemDTO>>("/audit-log", { query: { page: 1, page_size: 50 } });
  return { entries: (result.data ?? []).map(mapAuditLogEntry), meta: result.meta };
}

// --- Org structure dropdowns (used by AddEmployeeWizard) ---

export async function fetchPlants(): Promise<PlantListItemDTO[]> {
  const res = await apiFetch<{ data: PlantListItemDTO[] }>("/org/plants");
  return res.data;
}

export async function fetchDepartmentTree(): Promise<DepartmentTreeNodeDTO[]> {
  const res = await apiFetch<{ data: DepartmentTreeNodeDTO[] }>("/org/departments");
  return res.data;
}

export async function fetchHeadcount(): Promise<HeadcountRowDTO[]> {
  const res = await apiFetch<{ data: HeadcountRowDTO[] }>("/org/headcount");
  return res.data;
}

export async function createDepartment(data: DepartmentCreateRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/org/departments", {
    method: "POST",
    body: data,
  });
}

export async function updateDepartment(id: string, data: DepartmentUpdateRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/org/departments/${id}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deleteDepartment(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/org/departments/${id}`, {
    method: "DELETE",
  });
}

export async function fetchOrgChart(): Promise<OrgChartPlantDTO[]> {
  const res = await apiFetch<{ data: OrgChartPlantDTO[] }>("/org/chart");
  return res.data;
}

export async function assignPlantSupervisor(plantId: string, employeeId: string | null): Promise<{ id: string; supervisor?: OrgChartSupervisorDTO | null }> {
  return apiFetch<{ id: string; supervisor?: OrgChartSupervisorDTO | null }>(`/org/plants/${plantId}/supervisor`, {
    method: "PATCH",
    body: { employee_id: employeeId },
  });
}

export async function assignDepartmentSupervisor(departmentId: string, employeeId: string | null): Promise<{ id: string; supervisor?: OrgChartSupervisorDTO | null }> {
  return apiFetch<{ id: string; supervisor?: OrgChartSupervisorDTO | null }>(`/org/departments/${departmentId}/supervisor`, {
    method: "PATCH",
    body: { employee_id: employeeId },
  });
}

export async function assignLineSupervisor(lineId: string, employeeId: string | null): Promise<{ id: string; supervisor?: OrgChartSupervisorDTO | null }> {
  return apiFetch<{ id: string; supervisor?: OrgChartSupervisorDTO | null }>(`/org/lines/${lineId}/supervisor`, {
    method: "PATCH",
    body: { employee_id: employeeId },
  });
}

export async function fetchGrades(): Promise<RefDTO[]> {
  const res = await apiFetch<{ data: RefDTO[] }>("/grades");
  return res.data;
}

// --- Duplicate queue (GET /employees/duplicates, POST /employees/duplicates/:id/resolve) ---

export async function fetchDuplicateQueue(query: { page?: number; page_size?: number } = {}) {
  const res = await apiFetch<PaginatedDTO<DuplicateListItemDTO>>("/employees/duplicates", { query });
  return res;
}

export async function resolveDuplicate(id: string, resolution: "MERGED" | "DISMISSED", resolutionNotes?: string) {
  return await apiFetch<{ id: string; status: string }>(`/employees/duplicates/${id}/resolve`, {
    method: "POST",
    body: { resolution, resolution_notes: resolutionNotes },
  });
}

// --- Bulk import (POST /employees/bulk-import multipart, GET /employees/bulk-import/:jobId) ---

export async function startBulkImport(file: File): Promise<{ jobId: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await apiFetch<{ job_id: string }>("/employees/bulk-import", {
    method: "POST",
    body: form,
    // apiFetch JSON.stringify()s `body` by default and sets Content-Type: application/json — both
    // wrong for multipart. rawBody bypasses both (see client.ts).
    rawBody: true,
  });
  return { jobId: res.job_id };
}

export async function fetchBulkImportStatus(jobId: string): Promise<BulkImportStatusDTO> {
  return await apiFetch<BulkImportStatusDTO>(`/employees/bulk-import/${jobId}`);
}

export async function exportEmployees(payload: EmployeeExportReq): Promise<EmployeeExportRes> {
  return await apiFetch<EmployeeExportRes>("/employees/export", {
    method: "POST",
    body: payload,
  });
}

