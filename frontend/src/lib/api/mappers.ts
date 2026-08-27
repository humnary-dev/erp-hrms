import {
  AuditLogRecord,
  BankAccountRecord,
  CodeHistoryRecord,
  ContractRecord,
  DisciplinaryRecord,
  DocumentRecord,
  Employee,
  PositionHistoryRecord,
} from "@/types/workforce";
import {
  AuditLogItemDTO,
  BankAccountItemDTO,
  CodeHistoryItemDTO,
  ContractHistoryItemDTO,
  DisciplinaryDetailDTO,
  DisciplinaryListItemDTO,
  DocumentItemDTO,
  EmployeeDetailDTO,
  EmployeeListItemDTO,
  PositionHistoryItemDTO,
} from "./types";

function splitFullName(fullName: string | undefined): { lastName: string; firstName: string } {
  const name = fullName ?? "";
  const [lastName, ...rest] = name.split(" ");
  return { lastName: lastName ?? "", firstName: rest.join(" ") || name };
}

function calculateAge(dobStr?: string): number | undefined {
  if (!dobStr) return undefined;
  const dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return undefined;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 ? age : undefined;
}

/**
 * Shared by both the list-row and detail mappers — every field here comes from
 * EmployeeListItemDTO, which EmployeeDetailDTO extends. Table rows only ever carry this subset;
 * the detail fetch adds PII/employment-meta fields on top (see mapEmployeeDetail).
 *
 * The list endpoint's `fields` query param (backend dbkit's Lister projection) means dto here may
 * only carry a subset of keys — every access below is defensive against an omitted field rather
 * than assuming the full DTO shape.
 */
function mapListFields(dto: EmployeeListItemDTO): Omit<Employee, "isErased" | DetailOnlyFields> {
  const { lastName, firstName } = splitFullName(dto.full_name);
  return {
    id: dto.id,
    empCode: dto.emp_code ?? "",
    badgeNo: dto.badge_no,
    firstName,
    lastName,
    preferredName: dto.preferred_name,
    firstNameEn: firstName,
    lastNameEn: lastName,
    gender: (dto.gender ?? "") as Employee["gender"],
    dateOfBirth: dto.date_of_birth ?? "",
    age: calculateAge(dto.date_of_birth),
    state: dto.state,
    city: dto.city,
    province: dto.state || dto.city || "",
    mobilePrimary: dto.mobile_primary ?? "",
    nssfNo: dto.nssf_no,
    photoUrl: dto.photo_url ?? undefined,
    joinDate: dto.join_date ?? "",
    // employee_type was renamed employment_contract (a RefBrief) — the frontend's ContractType
    // union still keys off the tbl_employment_contract.code value (PERMANENT/PROBATION/FDC/...).
    employeeType: (dto.employment_contract?.code ?? "") as Employee["employeeType"],
    employmentContractId: dto.employment_contract?.id,
    status: (dto.employee_status ?? "") as Employee["status"],
    plantId: dto.plant?.id,
    plantName: dto.plant?.name ?? "",
    deptId: dto.department?.id,
    deptName: dto.department?.name ?? "",
    lineId: dto.line?.id,
    lineName: dto.line?.name ?? "",
    costCenter: dto.cost_center ? { id: dto.cost_center.id, code: dto.cost_center.code ?? "", name: dto.cost_center.name } : undefined,
    shiftGroup: dto.shift?.name ?? "",
    grade: dto.grade?.name ?? "",
    position: dto.position ? { id: dto.position.id, name: dto.position.name } : undefined,
    basicWageMonthly: dto.basic_wage_monthly ?? 0,
    overtimeBasicWageMonthly: dto.overtime_basic_wage_monthly ?? 0,
    createdByUser: dto.created_by_user ? { id: dto.created_by_user.id, name: dto.created_by_user.name, email: dto.created_by_user.code } : undefined,
  };
}

type DetailOnlyFields =
  | "nationalId"
  | "bloodType"
  | "nationality"
  | "maritalStatus"
  | "mobileSecondary"
  | "emergencyContactName"
  | "emergencyContactMobile"
  | "addressLine1"
  | "addressLine2"
  | "postalCode"
  | "currentAddress"
  | "educationDegree"
  | "probationEndDate"
  | "overtimeHourlyRate"
  | "positionBonus"
  | "skillBonus"
  | "supervisorId"
  | "supervisorName"
  | "laborBookNo"
  | "payFrequency"
  | "currency"
  | "hazardousDutyFlag"
  | "biometricMethod"
  | "isArchived";

export function mapEmployeeListItem(dto: EmployeeListItemDTO): Employee {
  return {
    ...mapListFields(dto),
    nationalId: "",
    bloodType: "",
    nationality: "",
    maritalStatus: "",
    emergencyContactName: "",
    emergencyContactMobile: "",
    currentAddress: "",
    educationDegree: "",
    overtimeHourlyRate: 0,
    payFrequency: "",
    currency: "",
    hazardousDutyFlag: false,
    isArchived: false,
    isErased: false,
  };
}

export function mapEmployeeDetail(dto: EmployeeDetailDTO): Employee {
  const isErased = dto.national_id === "[ERASED]";
  const addressParts = [dto.city, dto.state, dto.postal_code].filter(Boolean);
  return {
    ...mapListFields(dto),
    preferredName: dto.preferred_name,
    nationalId: dto.national_id ?? "",
    gender: (dto.gender as Employee["gender"]) ?? "",
    dateOfBirth: dto.date_of_birth ?? "",
    bloodType: dto.blood_type ?? "",
    nationality: dto.nationality?.name ?? "",
    nationalityId: dto.nationality?.id,
    isNonExpat: dto.is_non_expat ?? true,
    nssfNo: dto.nssf_no,
    maritalStatus: dto.marital_status ?? "",
    mobileSecondary: dto.mobile_secondary,
    emergencyContactName: dto.emergency_contact_name ?? "",
    emergencyContactMobile: dto.emergency_contact_mobile ?? "",
    emergencyContactRelationship: dto.emergency_contact_relationship,
    addressLine1: dto.address_line1,
    addressLine2: dto.address_line2,
    city: dto.city,
    state: dto.state,
    postalCode: dto.postal_code,
    currentAddress: dto.address_line1 || addressParts.join(", "),
    educationDegree: "",
    probationEndDate: dto.probation_end_date,
    basicWageMonthly: dto.basic_wage_monthly ?? 0,
    overtimeHourlyRate: dto.overtime_basic_wage_monthly ?? 0,
    overtimeBasicWageMonthly: dto.overtime_basic_wage_monthly ?? 0,
    positionBonus: dto.position_bonus ?? 0,
    skillBonus: dto.skill_bonus ?? 0,
    supervisorId: dto.reports_to?.id,
    supervisorName: dto.reports_to?.name,
    laborBookNo: dto.labor_book_no,
    payFrequency: (dto.pay_frequency as Employee["payFrequency"]) || "",
    currency: dto.currency ?? "",
    hazardousDutyFlag: dto.hazardous_duty_flag ?? false,
    biometricMethod: dto.biometric_method,
    isArchived: dto.is_archived ?? false,
    latestContract: dto.latest_contract
      ? {
          id: dto.latest_contract.id,
          contractType:
            dto.latest_contract.employment_contract?.name ??
            dto.latest_contract.employment_contract?.code ??
            "",
          contractTypeCode: dto.latest_contract.employment_contract?.code ?? "",
          otherName: dto.latest_contract.other_name,
          fromDate: dto.latest_contract.contract_from,
          toDate: dto.latest_contract.contract_to,
          duration: dto.latest_contract.duration,
          status: dto.latest_contract.status,
          basicSalary: dto.latest_contract.basic_salary,
        }
      : undefined,
    isErased,
  };
}

export function mapContractHistory(dto: ContractHistoryItemDTO): ContractRecord {
  return {
    id: dto.id,
    contractNo: `${dto.employment_contract?.code ?? "CTR"}-${dto.id.slice(0, 8)}`,
    contractType: dto.employment_contract?.name ?? dto.employment_contract?.code ?? "",
    employmentContractId: dto.employment_contract?.id,
    fromDate: dto.contract_from ?? "",
    toDate: dto.contract_to ?? "",
    basicSalary: dto.basic_salary ?? 0,
    status: dto.status,
    documentUrl: undefined,
    reportAttached: dto.report_attached ?? false,
    reportGeneratedAt: dto.report_generated_at,
  };
}

export function mapPositionHistory(dto: PositionHistoryItemDTO): PositionHistoryRecord {
  return {
    id: dto.id,
    effectiveDate: dto.valid_from,
    plantName: dto.plant?.name ?? "",
    deptName: dto.department?.name ?? "",
    lineName: dto.line?.name ?? "",
    positionName: dto.position?.name ?? "",
    grade: dto.grade?.name ?? "",
    gradeOtherName: dto.grade?.other_name,
    gradePoint: dto.grade?.point,
    shiftGroup: dto.shift?.name ?? "",
    basicWageMonthly: dto.basic_wage_monthly,
    overtimeBasicWageMonthly: dto.overtime_basic_wage_monthly ?? 0,
    positionBonus: dto.position_bonus ?? 0,
    skillBonus: dto.skill_bonus ?? 0,
    skillName: dto.skill?.name,
    currency: dto.currency,
    changeReason: dto.change_reason,
    approvedBy: "",
    reportsToId: dto.reports_to?.id,
    reportsToName: dto.reports_to?.name,
  };
}

export function mapBankAccount(dto: BankAccountItemDTO): BankAccountRecord {
  return {
    id: dto.id,
    bankName: dto.bank_name,
    accountNo: dto.account_no,
    accountName: dto.account_holder,
    splitPct: dto.split_pct,
    isPrimary: dto.is_primary,
    isOnHold: Boolean(dto.hold_until),
    holdUntil: dto.hold_until,
  };
}

export function mapDocument(dto: DocumentItemDTO): DocumentRecord {
  return {
    id: dto.id,
    category: dto.doc_type,
    fileName: dto.doc_label,
    docNo: dto.doc_no ?? "",
    fileSize: "",
    uploadedAt: dto.uploaded_at,
    expiryDate: dto.expiry_date,
    status: dto.is_verified ? "UPLOADED" : dto.expiry_date && new Date(dto.expiry_date) < new Date() ? "EXPIRED" : "UPLOADED",
    fileHash: dto.file_hash ?? "",
  };
}

export function mapDisciplinaryListItem(dto: DisciplinaryListItemDTO): DisciplinaryRecord {
  return {
    id: dto.id,
    referenceNo: dto.reference_no,
    incidentDate: dto.incident_date,
    type: dto.record_type as DisciplinaryRecord["type"],
    severity: dto.severity as DisciplinaryRecord["severity"],
    description: dto.violation_summary,
    issuedBy: "",
    status: dto.status as DisciplinaryRecord["status"],
  };
}

export function mapDisciplinaryDetail(dto: DisciplinaryDetailDTO): DisciplinaryRecord {
  return {
    id: dto.id,
    referenceNo: dto.reference_no,
    incidentDate: dto.incident_date,
    type: dto.record_type as DisciplinaryRecord["type"],
    severity: dto.severity as DisciplinaryRecord["severity"],
    description: dto.description || dto.violation_summary,
    issuedBy: dto.issued_by ?? "",
    status: dto.status as DisciplinaryRecord["status"],
    hasScan: dto.scans.length > 0,
    approvedBy: dto.approved_by,
    approvedAt: dto.approved_at,
    resolvedBy: dto.resolved_by,
    resolvedAt: dto.resolved_at,
    resolutionNotes: dto.resolution_notes ?? "",
    scans: dto.scans.map((s) => ({ docId: s.doc_id, docLabel: s.doc_label, uploadedAt: s.uploaded_at })),
  };
}

export function mapAuditLogEntry(dto: AuditLogItemDTO): AuditLogRecord {
  return {
    id: dto.id,
    action: dto.action,
    fieldName: dto.field_name,
    oldValue: dto.old_value,
    newValue: dto.new_value,
    changedBy: dto.changed_by,
    timestamp: dto.changed_at,
    ipAddress: dto.ip_address,
    employeeId: dto.employee_id,
  };
}

export function mapCodeHistory(dto: CodeHistoryItemDTO, index: number): CodeHistoryRecord {
  return {
    id: `${dto.emp_code}-${dto.valid_from}-${index}`,
    empCode: dto.emp_code,
    validFrom: dto.valid_from,
    validTo: dto.valid_to ?? null,
    changeReason: dto.change_reason,
  };
}
