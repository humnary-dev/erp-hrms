export type EmployeeStatus = "ACTIVE" | "PROBATION" | "SUSPENDED" | "TERMINATED";
export type ContractType = "PERMANENT" | "PROBATION" | "FDC" | "TEMP" | "APPRENTICE" | "AGENCY";
export type SkillGrade = string;
export type DisciplinaryType = "VERBAL_WARNING" | "WRITTEN_WARNING" | "SHOW_CAUSE_NOTICE" | "SUSPENSION" | "TERMINATION_NOTICE";

export interface ContractRecord {
  id: string;
  /** Not a real backend field (no contract_no column) — synthesized from employment_contract.code + id for display. */
  contractNo: string;
  contractType: string;
  /** tbl_employment_contract.id this record uses — needed to renew with the same contract type via POST /employees/:id/contracts. */
  employmentContractId?: string;
  fromDate: string;
  toDate: string;
  basicSalary: number;
  status: string;
  documentUrl?: string;
  /** True when a generated contract-report PDF has been persisted against this contract row. */
  reportAttached?: boolean;
  /** ISO timestamp of when the attached report was last (re)generated. */
  reportGeneratedAt?: string;
}

export interface PositionHistoryRecord {
  id: string;
  effectiveDate: string;
  plantName: string;
  deptName: string;
  lineName: string;
  positionName?: string;
  grade: string;
  gradeOtherName?: string;
  gradePoint?: number;
  shiftGroup: string;
  basicWageMonthly: number;
  overtimeBasicWageMonthly?: number;
  positionBonus?: number;
  skillBonus?: number;
  skillName?: string;
  currency?: string;
  changeReason: string;
  approvedBy: string;
  reportsToId?: string;
  reportsToName?: string;
}

export interface BankAccountRecord {
  id: string;
  bankName: string;
  accountNo: string;
  accountName: string;
  splitPct: number;
  isPrimary: boolean;
  isOnHold: boolean;
  holdUntil?: string;
}

export interface DocumentRecord {
  id: string;
  /** Real backend keys this off doc_type (e.g. NATIONAL_ID/HEALTH_CLEARANCE/CONTRACT/EDUCATION), not a fixed union. */
  category: string;
  fileName: string;
  docNo?: string;
  fileSize: string;
  uploadedAt: string;
  expiryDate?: string;
  status: "UPLOADED" | "MISSING" | "EXPIRED";
  fileHash: string;
}

export interface DisciplinaryScanRecord {
  docId: string;
  docLabel: string;
  uploadedAt: string;
}

export interface DisciplinaryRecord {
  id: string;
  referenceNo: string;
  incidentDate: string;
  type: DisciplinaryType;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  issuedBy: string;
  status: "OPEN" | "UNDER_INVESTIGATION" | "CLOSED" | "APPEALED" | "RESCINDED";
  attachmentUrl?: string;
  /** Server-generated <TYPE_CODE>/<YEAR>/<DEPT>/<SEQ> reference, present once created. */
  hasScan?: boolean;
  /** Only populated on the detail fetch (GET .../disciplinary-records/:recordId), same as scans. */
  approvedBy?: string;
  approvedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  scans?: DisciplinaryScanRecord[];
}

export interface AuditLogRecord {
  id: string;
  action: string;
  fieldName?: string;
  oldValue?: string;
  newValue?: string;
  changedBy: string;
  timestamp: string;
  ipAddress?: string;
  employeeId?: string;
  empCode?: string;
  empName?: string;
}

export interface CodeHistoryRecord {
  id: string;
  empCode: string;
  validFrom: string;
  validTo: string | null;
  changeReason: string;
}

export interface Employee {
  id: string;
  empCode: string;
  badgeNo?: string;
  firstName: string;
  lastName: string;
  preferredName?: string;
  firstNameEn: string;
  lastNameEn: string;
  nationalId: string;
  gender: "MALE" | "FEMALE" | "OTHER" | "";
  dateOfBirth: string;
  bloodType: string;
  nationality: string;
  nationalityId?: string;
  isNonExpat?: boolean;
  nssfNo?: string;
  /** No marital_status field exists in the real backend schema/API — always empty. */
  maritalStatus: string;
  mobilePrimary: string;
  mobileSecondary?: string;
  emergencyContactName: string;
  emergencyContactMobile: string;
  emergencyContactRelationship?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  currentAddress: string;
  /** No education_degree field exists in the real backend schema/API — always empty. */
  educationDegree: string;
  educationSchoolName?: string;
  educationFieldOfStudy?: string;
  educationGraduationDate?: string;
  /** The raw object storage key POST /employees/:id/photo wrote (employees.photo_url), NOT a
   *  directly-renderable URL — presigned GET URLs expire in 30s (§8), so this can't be put
   *  straight into an <img src>. Use useEmployeePhotoUrlQuery(employee.id) to get a live,
   *  auto-refreshing display URL instead. */
  photoUrl?: string;

  // Employment Details
  joinDate: string;
  probationEndDate?: string;
  employeeType: ContractType;
  employmentContractId?: string;
  status: EmployeeStatus;
  plantId?: string;
  plantName: string;
  deptId?: string;
  deptName: string;
  lineId?: string;
  lineName: string;
  shiftGroup: string;
  grade: SkillGrade;
  basicWageMonthly: number;
  overtimeHourlyRate: number;
  overtimeBasicWageMonthly: number;
  /** Currently-active position/skill bonus (from tbl_employee_payment_setting) — only populated on
   *  the detail fetch, same as overtimeHourlyRate/currency/payFrequency etc. */
  positionBonus?: number;
  skillBonus?: number;

  position?: {
    id: string;
    name: string;
  };
  gradeId?: string;
  shiftId?: string;
  reportsToId?: string;

  // Supervisor & Reporting
  supervisorId?: string;
  supervisorName?: string;
  createdByUser?: {
    id: string;
    name: string;
    email?: string;
  };
  age?: number;
  province?: string;
  costCenter?: {
    id: string;
    code: string;
    name: string;
  };

  // Employment extras — returned by GET /employees/:id but unused by the frontend until now.
  laborBookNo?: string;
  payFrequency: "MONTHLY" | "WEEKLY" | "BIWEEKLY" | "";
  currency: string;
  hazardousDutyFlag: boolean;
  /** FINGERPRINT | FACE | RFID | PIN, or empty if never enrolled. Read-only here — only settable
   *  via the consent-gated POST /employees/:id/biometric-enrollment flow, never a generic edit. */
  biometricMethod?: string;
  isArchived: boolean;

  latestContract?: {
    id: string;
    contractType: string;
    contractTypeCode?: string;
    otherName?: string;
    fromDate?: string;
    toDate?: string;
    duration?: number;
    status?: string;
    basicSalary?: number;
  };

  isErased: boolean;
}
