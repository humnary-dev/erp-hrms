import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import {
  applyEmployeeUpdates,
  buildAuditTrailFromChanges,
  detectFieldChanges,
  verifyAuditTrail,
} from "./detectFieldChanges";
import type {
  AuditTrailEntry,
  Employee,
  EmployeeUpdateInput,
  UpdateEmployeeResult,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const EMPLOYEES_FILE = path.join(DATA_DIR, "employees.json");
const AUDIT_FILE = path.join(DATA_DIR, "audit-trail.json");

const SEED_EMPLOYEES: Employee[] = [
  {
    id: "emp_001",
    employeeCode: "HR-1001",
    firstName: "Aisha",
    lastName: "Rahman",
    email: "aisha.rahman@humnary.dev",
    phone: "+62 812-1000-1001",
    department: "People Operations",
    jobTitle: "HR Business Partner",
    employmentType: "full_time",
    status: "active",
    managerName: "Nadia Putri",
    workLocation: "Jakarta HQ",
    hireDate: "2022-03-14",
    updatedAt: "2026-01-10T08:00:00.000Z",
  },
  {
    id: "emp_002",
    employeeCode: "HR-1002",
    firstName: "Jonas",
    lastName: "Keller",
    email: "jonas.keller@humnary.dev",
    phone: "+62 812-1000-1002",
    department: "Engineering",
    jobTitle: "Staff Engineer",
    employmentType: "full_time",
    status: "active",
    managerName: "Mei Chen",
    workLocation: "Remote — Singapore",
    hireDate: "2021-08-02",
    updatedAt: "2026-02-01T09:30:00.000Z",
  },
  {
    id: "emp_003",
    employeeCode: "HR-1003",
    firstName: "Siti",
    lastName: "Nurhaliza",
    email: "siti.nurhaliza@humnary.dev",
    phone: "+62 812-1000-1003",
    department: "Finance",
    jobTitle: "Payroll Specialist",
    employmentType: "part_time",
    status: "on_leave",
    managerName: "Nadia Putri",
    workLocation: "Bandung Hub",
    hireDate: "2023-11-20",
    updatedAt: "2026-03-15T11:00:00.000Z",
  },
];

async function ensureDataFiles(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(EMPLOYEES_FILE);
  } catch {
    await fs.writeFile(
      EMPLOYEES_FILE,
      JSON.stringify(SEED_EMPLOYEES, null, 2),
      "utf8",
    );
  }
  try {
    await fs.access(AUDIT_FILE);
  } catch {
    await fs.writeFile(AUDIT_FILE, JSON.stringify([], null, 2), "utf8");
  }
}

async function readEmployees(): Promise<Employee[]> {
  await ensureDataFiles();
  const raw = await fs.readFile(EMPLOYEES_FILE, "utf8");
  return JSON.parse(raw) as Employee[];
}

async function writeEmployees(employees: Employee[]): Promise<void> {
  await ensureDataFiles();
  await fs.writeFile(EMPLOYEES_FILE, JSON.stringify(employees, null, 2), "utf8");
}

async function readAuditTrail(): Promise<AuditTrailEntry[]> {
  await ensureDataFiles();
  const raw = await fs.readFile(AUDIT_FILE, "utf8");
  return JSON.parse(raw) as AuditTrailEntry[];
}

async function writeAuditTrail(entries: AuditTrailEntry[]): Promise<void> {
  await ensureDataFiles();
  await fs.writeFile(AUDIT_FILE, JSON.stringify(entries, null, 2), "utf8");
}

export async function listEmployees(): Promise<Employee[]> {
  return readEmployees();
}

export async function getEmployee(id: string): Promise<Employee | null> {
  const employees = await readEmployees();
  return employees.find((e) => e.id === id) ?? null;
}

export async function listAuditTrail(
  employeeId?: string,
): Promise<AuditTrailEntry[]> {
  const entries = await readAuditTrail();
  const filtered = employeeId
    ? entries.filter((e) => e.employeeId === employeeId)
    : entries;
  return filtered.sort((a, b) => b.changedAt.localeCompare(a.changedAt));
}

export async function updateEmployee(
  id: string,
  updates: EmployeeUpdateInput,
  changedBy = "hr.admin@humnary.dev",
): Promise<UpdateEmployeeResult | null> {
  const employees = await readEmployees();
  const index = employees.findIndex((e) => e.id === id);
  if (index < 0) return null;

  const before = employees[index];
  const detectedChanges = detectFieldChanges(before, updates);

  if (detectedChanges.length === 0) {
    const emptyAudit = {
      ...buildAuditTrailFromChanges({
        id: randomUUID(),
        employeeId: id,
        changes: [],
        changedBy,
        note: "No field changes detected.",
      }),
      verification: {
        status: "verified" as const,
        matchedFieldCount: 0,
        detectedFieldCount: 0,
        message: "Verified: no field changes detected; audit trail empty.",
        checkedAt: new Date().toISOString(),
      },
    };

    return {
      employee: before,
      auditTrail: emptyAudit,
      detectedChanges: [],
    };
  }

  const after = applyEmployeeUpdates(before, updates);
  const draft = buildAuditTrailFromChanges({
    id: randomUUID(),
    employeeId: id,
    changes: detectedChanges,
    changedBy,
    note: "Auto-filled from detected field changes on employee edit.",
  });
  const verification = verifyAuditTrail(draft, before, after);
  const auditTrail: AuditTrailEntry = { ...draft, verification };

  employees[index] = after;
  await writeEmployees(employees);

  const trail = await readAuditTrail();
  trail.push(auditTrail);
  await writeAuditTrail(trail);

  return {
    employee: after,
    auditTrail,
    detectedChanges,
  };
}
