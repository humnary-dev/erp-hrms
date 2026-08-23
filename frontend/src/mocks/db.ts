import { MOCK_EMPLOYEES, MockEmployee } from "@/lib/mockData";
import {
  AuditLogItemDTO,
  BankAccountItemDTO,
  ContractHistoryItemDTO,
  DisciplinaryListItemDTO,
  DocumentItemDTO,
  EmployeeDetailDTO,
  EmployeeListItemDTO,
  PaymentSettingCatalogItemDTO,
  PositionHistoryItemDTO,
  RefDTO,
} from "@/lib/api/types";

function ref(id: string, name: string): RefDTO {
  return { id, name };
}

export function toListItemDTO(emp: MockEmployee): EmployeeListItemDTO {
  return {
    id: emp.id,
    emp_code: emp.empCode,
    badge_no: emp.badgeNo,
    full_name: `${emp.lastName} ${emp.firstName}`.trim(),
    department: ref(emp.deptId, emp.deptName),
    plant: ref(emp.plantId, emp.plantName),
    line: ref(emp.lineId, emp.lineName),
    shift: ref(`shift-${emp.shiftGroup}`, emp.shiftGroup),
    grade: ref(`grade-${emp.grade}`, emp.grade),
    employment_contract: { ...ref(`contract-${emp.employeeType}`, emp.employeeType), code: emp.employeeType },
    employee_status: emp.status,
    join_date: emp.joinDate,
    biometric_enrolled: true,
    photo_url: emp.photoUrl,
    mobile_primary: emp.mobilePrimary,
    created_at: `${emp.joinDate}T00:00:00Z`,
    updated_at: new Date().toISOString(),
  };
}

export function toDetailDTO(emp: MockEmployee): EmployeeDetailDTO {
  return {
    ...toListItemDTO(emp),
    date_of_birth: emp.dateOfBirth,
    gender: emp.gender,
    blood_type: emp.bloodType,
    national_id: emp.nationalId,
    mobile_secondary: undefined,
    emergency_contact_name: emp.emergencyContactName,
    emergency_contact_mobile: emp.emergencyContactMobile,
    address_line1: emp.addressLine1,
    nationality: ref("nat-vn", emp.nationality),
    basic_wage_monthly: emp.basicWageMonthly,
    overtime_basic_wage_monthly: emp.basicWageMonthly,
    probation_end_date: emp.probationEndDate,
    pay_frequency: "MONTHLY",
    currency: "USD",
    reports_to: emp.supervisorName ? ref(`sup-${emp.id}`, emp.supervisorName) : undefined,
    hazardous_duty_flag: false,
    is_archived: false,
  };
}

function toPositionDTO(emp: MockEmployee, p: MockEmployee["positionHistory"][number]): PositionHistoryItemDTO {
  return {
    id: p.id,
    valid_from: p.effectiveDate,
    plant: ref(emp.plantId, p.plantName),
    department: ref(emp.deptId, p.deptName),
    line: ref(emp.lineId, p.lineName),
    grade: ref(`grade-${p.grade}`, p.grade),
    shift: ref(`shift-${p.shiftGroup}`, p.shiftGroup),
    basic_wage_monthly: p.basicWageMonthly,
    overtime_basic_wage_monthly: p.basicWageMonthly,
    currency: "USD",
    change_reason: p.changeReason,
  };
}

function toContractDTO(c: MockEmployee["contracts"][number]): ContractHistoryItemDTO {
  return {
    id: c.id,
    employment_contract: ref(`contract-${c.contractType}`, c.contractType),
    contract_from: c.fromDate,
    contract_to: c.toDate,
    status: c.status,
    basic_salary: c.basicSalary,
    created_at: c.fromDate,
  };
}

function toBankAccountDTO(b: MockEmployee["bankAccounts"][number], unmask: boolean): BankAccountItemDTO {
  return {
    id: b.id,
    account_holder: b.accountName,
    bank_name: b.bankName,
    account_no: unmask ? b.accountNo : b.accountNo.length > 4 ? "••••••••" + b.accountNo.slice(-4) : "••••••••",
    account_type: "SAVINGS",
    split_pct: b.splitPct,
    is_primary: b.isPrimary,
    is_active: true,
    hold_until: b.holdUntil,
  };
}

function toDocumentDTO(d: MockEmployee["documents"][number]): DocumentItemDTO {
  return {
    id: d.id,
    doc_type: d.category,
    doc_label: d.fileName,
    file_hash: d.fileHash,
    expiry_date: d.expiryDate,
    is_verified: d.status === "UPLOADED",
    uploaded_at: d.uploadedAt,
    is_current: true,
  };
}

function toDisciplinaryDTO(d: MockEmployee["disciplinaryRecords"][number]): DisciplinaryListItemDTO {
  return {
    id: d.id,
    record_type: d.type,
    severity: d.severity,
    reference_no: d.referenceNo,
    incident_date: d.incidentDate,
    violation_summary: d.description,
    status: d.status,
  };
}

function toAuditLogDTO(employeeId: string, a: MockEmployee["auditLogs"][number]): AuditLogItemDTO {
  return {
    id: a.id,
    employee_id: employeeId,
    action: a.action,
    field_name: a.fieldName,
    old_value: a.oldValue,
    new_value: a.newValue,
    changed_by: a.changedBy,
    changed_at: a.timestamp,
    ip_address: a.ipAddress,
  };
}

class MockWorkforceDb {
  private employees: MockEmployee[] = MOCK_EMPLOYEES.map((e) => structuredClone(e));

  private paymentSettings: PaymentSettingCatalogItemDTO[] = [
    { id: "ps-1", code: "OT_BASE_150", name: "Overtime Base Rate", category: "BENEFIT", calc_type: "FORMULA", is_required: true, formula_version: 1, is_active: true },
    { id: "ps-2", code: "ALLOWANCE_HAZARD", name: "Hazardous Duty Allowance", category: "BENEFIT", calc_type: "FORMULA", is_required: false, formula_version: 1, is_active: true },
  ];

  list(): MockEmployee[] {
    return this.employees;
  }

  get(id: string): MockEmployee | undefined {
    return this.employees.find((e) => e.id === id);
  }

  insert(employee: MockEmployee): MockEmployee {
    this.employees = [employee, ...this.employees];
    return employee;
  }

  positions(id: string): PositionHistoryItemDTO[] {
    const emp = this.get(id);
    return emp ? emp.positionHistory.map((p) => toPositionDTO(emp, p)) : [];
  }

  contracts(id: string): ContractHistoryItemDTO[] {
    const emp = this.get(id);
    return emp ? emp.contracts.map(toContractDTO) : [];
  }

  bankAccounts(id: string, unmask: boolean): BankAccountItemDTO[] {
    const emp = this.get(id);
    return emp ? emp.bankAccounts.map((b) => toBankAccountDTO(b, unmask)) : [];
  }

  documents(id: string): DocumentItemDTO[] {
    const emp = this.get(id);
    return emp ? emp.documents.map(toDocumentDTO) : [];
  }

  disciplinaryRecords(id: string): { records: DisciplinaryListItemDTO[]; escalationFlagged: boolean } {
    const emp = this.get(id);
    if (!emp) return { records: [], escalationFlagged: false };
    const records = emp.disciplinaryRecords.map(toDisciplinaryDTO);
    const escalationFlagged = records.filter((r) => r.status === "OPEN" || r.status === "UNDER_INVESTIGATION").length >= 3;
    return { records, escalationFlagged };
  }

  addDisciplinaryRecord(employeeId: string, record: MockEmployee["disciplinaryRecords"][number]): MockEmployee | undefined {
    const emp = this.get(employeeId);
    if (!emp) return undefined;
    emp.disciplinaryRecords = [record, ...emp.disciplinaryRecords];
    if (record.type === "SUSPENSION") emp.status = "SUSPENDED";

    emp.auditLogs.unshift({
      id: "audit-" + Date.now(),
      action: "DISCIPLINARY_RECORD_CREATE",
      fieldName: undefined,
      oldValue: undefined,
      newValue: `${record.type} (${record.referenceNo})`,
      changedBy: record.issuedBy,
      timestamp: new Date().toISOString(),
      ipAddress: "127.0.0.1",
    });
    return emp;
  }

  addPositionChange(
    employeeId: string,
    payload: { valid_from: string; change_reason: string; basic_wage_monthly?: number }
  ): MockEmployee | undefined {
    const emp = this.get(employeeId);
    if (!emp) return undefined;
    const oldWage = emp.basicWageMonthly;
    const newWage = payload.basic_wage_monthly ?? emp.basicWageMonthly;
    emp.positionHistory = [
      {
        id: "pos-" + Date.now(),
        effectiveDate: payload.valid_from,
        plantName: emp.plantName,
        deptName: emp.deptName,
        lineName: emp.lineName,
        grade: emp.grade,
        shiftGroup: emp.shiftGroup,
        basicWageMonthly: newWage,
        changeReason: payload.change_reason,
      },
      ...emp.positionHistory,
    ];
    emp.basicWageMonthly = newWage;
    emp.auditLogs.unshift({
      id: "audit-" + Date.now(),
      action: "UPDATE",
      fieldName: "basic_wage_monthly",
      oldValue: String(oldWage),
      newValue: `${newWage} (${payload.change_reason})`,
      changedBy: "HR_ADMIN",
      timestamp: new Date().toISOString(),
      ipAddress: "127.0.0.1",
    });
    return emp;
  }

  terminate(employeeId: string, reason: string): MockEmployee | undefined {
    const emp = this.get(employeeId);
    if (!emp) return undefined;
    const oldStatus = emp.status;
    emp.status = "TERMINATED";
    emp.auditLogs.unshift({
      id: "audit-" + Date.now(),
      action: "TERMINATE",
      fieldName: "employee_status",
      oldValue: oldStatus,
      newValue: `TERMINATED: ${reason}`,
      changedBy: "HR_ADMIN",
      timestamp: new Date().toISOString(),
      ipAddress: "127.0.0.1",
    });
    return emp;
  }

  reinstate(employeeId: string, reason: string): MockEmployee | undefined {
    const emp = this.get(employeeId);
    if (!emp) return undefined;
    const oldStatus = emp.status;
    emp.status = "ACTIVE";
    emp.auditLogs.unshift({
      id: "audit-" + Date.now(),
      action: "REINSTATE",
      fieldName: "employee_status",
      oldValue: oldStatus,
      newValue: `REINSTATE: ${reason}`,
      changedBy: "HR_ADMIN",
      timestamp: new Date().toISOString(),
      ipAddress: "127.0.0.1",
    });
    return emp;
  }

  getPaymentSettings(): PaymentSettingCatalogItemDTO[] {
    return this.paymentSettings;
  }

  addPaymentSetting(setting: Omit<PaymentSettingCatalogItemDTO, "id">): PaymentSettingCatalogItemDTO {
    const created: PaymentSettingCatalogItemDTO = { ...setting, id: "ps-" + Date.now() };
    this.paymentSettings.push(created);
    return created;
  }

  employeeAuditLog(employeeId: string): AuditLogItemDTO[] {
    const emp = this.get(employeeId);
    return emp ? emp.auditLogs.map((a) => toAuditLogDTO(employeeId, a)) : [];
  }

  globalAuditLog(): AuditLogItemDTO[] {
    return this.employees
      .flatMap((emp) => emp.auditLogs.map((a) => toAuditLogDTO(emp.id, a)))
      .sort((a, b) => b.changed_at.localeCompare(a.changed_at));
  }
}

export const workforceDb = new MockWorkforceDb();
