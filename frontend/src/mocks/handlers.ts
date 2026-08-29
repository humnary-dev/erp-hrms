import { http, HttpResponse } from "msw";
import { workforceDb, toDetailDTO, toListItemDTO } from "./db";
import {
  CreateDisciplinaryRecordRequest,
  CreateEmployeeRequest,
  CreatePositionChangeRequest,
  EmployeeListItemDTO,
  PaymentSettingCreateRequest,
} from "@/lib/api/types";
import { MockEmployee } from "@/lib/mockData";

const BASE = "/api/v1/workforce";

function ok<T>(data: T) {
  return HttpResponse.json({ code: 0, message: "OK", data });
}

function fail(message: string, code: number, status: number) {
  return HttpResponse.json({ code, message, data: null }, { status });
}

// Mirrors backend/internal/consts/rbac.go's role gate, enforced here off the dev-only X-Dev-Role
// header (see client.ts) so a gated action can't be reached by calling the mock API directly, only
// gated by the UI's disabled-state.
function requireRole(request: Request, allowed: string[]) {
  const role = request.headers.get("X-Dev-Role");
  if (!role || !allowed.includes(role)) {
    return fail(`Forbidden: requires one of [${allowed.join(", ")}], got ${role ?? "none"}`, 403, 403);
  }
  return null;
}

function projectFields<T extends object>(item: T, fields: string | null): T {
  if (!fields) return item;
  const keys = fields.split(",").map((k) => k.trim());
  const projected = {} as T;
  for (const key of keys) {
    if (key in item) projected[key as keyof T] = item[key as keyof T];
  }
  return projected;
}

function sortListItems(items: EmployeeListItemDTO[], sort: string | null): EmployeeListItemDTO[] {
  if (!sort) return items;
  const [field, dir] = sort.split(":");
  const factor = dir === "desc" ? -1 : 1;
  const key = field === "join_date" ? "join_date" : field === "emp_code" ? "emp_code" : "full_name";
  return [...items].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * factor);
}

// --- Plant mock state ---------------------------------------------------------------------------
// Everything below was originally a stateless canned response — every GET returned the same
// literal object no matter what a prior PUT/PATCH/POST sent, so any edit *looked* like it saved
// (200 + success toast) but reverted the instant the page reloaded, since the read side never
// reflected the write.
//
// A plain in-memory Map isn't enough to fix that: MSW's browser worker is (re-)started fresh from
// `instrumentation-client.ts` on every full page load, which re-imports this module and would
// re-create empty Maps each time — so a hard refresh (the exact thing someone doing "did my save
// actually work?" would do) always wiped it right back out. Backing these stores with
// `localStorage` instead makes them survive a real reload, same as they would against the actual
// Postgres-backed backend — closer to reality than a session-only mock, and without needing MSW's
// heavier IndexedDB-based persistence for what's a handful of small JSON blobs.

const DEMO_PLANT_ID = "00000000-0000-0000-0000-000000000201";

function loadJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`hrms_mock_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`hrms_mock_${key}`, JSON.stringify(value));
  } catch {
    // Quota exceeded or storage disabled — dev-mock convenience only, safe to drop.
  }
}

type PlantOperational = { code: string; name: string; address: string; timezone: string; is_active: boolean };

function getPlantOperational(id: string): PlantOperational {
  const store = loadJSON<Record<string, PlantOperational>>("plant_operational", {});
  return (
    store[id] ?? {
      code: "PU1",
      name: "Plant 1 — PPSEZ Garment Assembly",
      address: "Phnom Penh Special Economic Zone, National Road 4",
      timezone: "Asia/Phnom_Penh",
      is_active: true,
    }
  );
}

function setPlantOperational(id: string, value: PlantOperational): void {
  const store = loadJSON<Record<string, PlantOperational>>("plant_operational", {});
  store[id] = value;
  saveJSON("plant_operational", store);
}

// --- Department mock state -----------------------------------------------------------------------
// Mirrors backend/internal/logic/workforce/org_structure_service.go: departments store a plant_id
// FK, never a plant name, and create/update reject a plant_id that doesn't resolve to a real plant
// (plantRef below is the mock's stand-in for that lookup — it must match the exact set of plants
// GET /org/plants returns, since a plant_id this handler doesn't recognize should 422 the same way
// an unrelated one would against the real backend).

interface DepartmentRow {
  id: string;
  code: string;
  name: string;
  plant_id: string;
  parent_department_id?: string;
  authorized_headcount?: number;
  is_active: boolean;
}

function plantRef(plantId: string): { id: string; name: string; code: string } | undefined {
  if (plantId === DEMO_PLANT_ID) {
    const demo = getPlantOperational(DEMO_PLANT_ID);
    return { id: DEMO_PLANT_ID, name: demo.name, code: demo.code };
  }
  if (plantId === "plant-2") {
    return { id: "plant-2", name: "Plant 2 — Electronics & SMT", code: "PU2" };
  }
  return undefined;
}

function defaultDepartments(): DepartmentRow[] {
  return [
    { id: "dept-machining", code: "MCH", name: "Machining & Stamping", plant_id: DEMO_PLANT_ID, authorized_headcount: 85, is_active: true },
    { id: "dept-qa", code: "QA", name: "Quality Assurance", plant_id: DEMO_PLANT_ID, authorized_headcount: 45, is_active: true },
    { id: "dept-maintenance", code: "MNT", name: "Maintenance & Engineering", plant_id: DEMO_PLANT_ID, authorized_headcount: 25, is_active: true },
    { id: "dept-logistics", code: "LOG", name: "Logistics & Materials", plant_id: "plant-2", authorized_headcount: 30, is_active: true },
  ];
}

function getDepartments(): DepartmentRow[] {
  return loadJSON<DepartmentRow[]>("departments", defaultDepartments());
}

function setDepartments(rows: DepartmentRow[]): void {
  saveJSON("departments", rows);
}

function defaultRegistration(plantId: string): Record<string, unknown> {
  return {
    id: "reg-1",
    plant_id: plantId,
    legal_name: "PPSEZ Garment Assembly Plant 1 Co., Ltd.",
    name_khmer: "រោងចក្រកាត់ដេរ ភ្នំពេញ SEZ ១",
    name_chinese: "金边特区服装一厂",
    address: "Phnom Penh Special Economic Zone, National Road 4, Sangkat Choam Chao, Khan Pur Senchey, Phnom Penh, Cambodia",
    address_khmer: "តំបន់សេដ្ឋកិច្ចពិសេសភ្នំពេញ ផ្លូវជាតិលេខ ៤ សង្កាត់ចោមចៅ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ",
    tin: "VAT-8899112233",
    registration_no: "REG-2026-PPSEZ-001",
    enterprise_nature: "Garment & Textile Manufacturing",
    owner_name: "Chen Wei",
    owner_sex: "MALE",
    general_manager_name: "Sok Vanna",
    factory_manager_name: "Lim Chhay",
    accountant_name: "Chan Sopheap",
    hr_manager_name: "Meas Bopha",
    book_keeper_name: "Heng Rattana",
    updated_at: new Date().toISOString(),
  };
}

function getRegistration(id: string): Record<string, unknown> {
  const store = loadJSON<Record<string, Record<string, unknown>>>("plant_registration", {});
  return store[id] ?? defaultRegistration(id);
}

function setRegistration(id: string, value: Record<string, unknown>): void {
  const store = loadJSON<Record<string, Record<string, unknown>>>("plant_registration", {});
  store[id] = value;
  saveJSON("plant_registration", store);
}

const DEFAULT_LOGO_URL = "https://images.unsplash.com/photo-1541888946425-d0fbb186a5b7?auto=format&fit=crop&q=80&w=256";

function getPlantLogo(id: string): string | undefined {
  return loadJSON<Record<string, string>>("plant_logo", {})[id];
}

function setPlantLogo(id: string, url: string): void {
  const store = loadJSON<Record<string, string>>("plant_logo", {});
  store[id] = url;
  saveJSON("plant_logo", store);
}

async function fileToDataUrl(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < buf.length; i += chunkSize) {
    binary += String.fromCharCode(...buf.subarray(i, i + chunkSize));
  }
  return `data:${file.type};base64,${btoa(binary)}`;
}

interface PlantPayrollCurrencyHistoryRow {
  id: string;
  primary_currency: string;
  secondary_currency: string;
  exchange_rate: number;
  valid_from: string;
  valid_to?: string;
  change_reason?: string;
  created_at?: string;
}

function defaultCurrencyHistory(): PlantPayrollCurrencyHistoryRow[] {
  return [
    {
      id: "currency-1",
      primary_currency: "USD",
      secondary_currency: "KHR",
      exchange_rate: 4100,
      valid_from: "2026-01-01",
      change_reason: "NBC monthly rate update",
      created_at: new Date().toISOString(),
    },
    {
      id: "currency-0",
      primary_currency: "USD",
      secondary_currency: "KHR",
      exchange_rate: 4050,
      valid_from: "2025-07-01",
      valid_to: "2025-12-31",
      change_reason: "Initial setup",
    },
  ];
}

function getCurrencyHistory(id: string): PlantPayrollCurrencyHistoryRow[] {
  const store = loadJSON<Record<string, PlantPayrollCurrencyHistoryRow[]>>("plant_currency_history", {});
  return store[id] ?? defaultCurrencyHistory();
}

function setCurrencyHistory(id: string, rows: PlantPayrollCurrencyHistoryRow[]): void {
  const store = loadJSON<Record<string, PlantPayrollCurrencyHistoryRow[]>>("plant_currency_history", {});
  store[id] = rows;
  saveJSON("plant_currency_history", store);
}

export const handlers = [
  http.get(`${BASE}/employees`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Math.min(Number(url.searchParams.get("page_size") ?? 50), 200);
    const search = url.searchParams.get("search")?.toLowerCase() ?? "";
    const employeeType = url.searchParams.get("employee_type");
    const employeeStatus = url.searchParams.get("employee_status");
    const departmentId = url.searchParams.get("department_id");
    const sort = url.searchParams.get("sort");
    const fields = url.searchParams.get("fields");

    let items = workforceDb.list().map(toListItemDTO);

    if (search) {
      items = items.filter(
        (e) => e.full_name.toLowerCase().includes(search) || e.emp_code.toLowerCase().includes(search) || e.badge_no.includes(search)
      );
    }
    if (employeeType) items = items.filter((e) => e.employment_contract?.code === employeeType);
    if (employeeStatus) items = items.filter((e) => e.employee_status === employeeStatus);
    if (departmentId) items = items.filter((e) => e.department?.id === departmentId);

    items = sortListItems(items, sort);

    const total = items.length;
    const start = (page - 1) * pageSize;
    const pageItems = items.slice(start, start + pageSize).map((item) => projectFields(item, fields));

    return ok({
      data: pageItems,
      meta: { page, page_size: pageSize, total, total_pages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  }),

  http.get(`${BASE}/employees/:id`, ({ params }) => {
    const employee = workforceDb.get(params.id as string);
    if (!employee) return fail("Employee not found", 404, 404);
    return ok(toDetailDTO(employee));
  }),

  http.post(`${BASE}/employees`, async ({ request }) => {
    const body = (await request.json()) as CreateEmployeeRequest;
    if (!body.full_name || !body.national_id || !body.badge_no) {
      return fail("badge_no, full_name and national_id are required", 400, 422);
    }
    const seq = 500 + Math.floor(Math.random() * 400);
    const [lastName, ...rest] = body.full_name.split(" ");
    const newEmployee: MockEmployee = {
      id: "emp-" + Date.now(),
      empCode: `EMP-0${seq}`,
      badgeNo: body.badge_no,
      firstName: rest.join(" ") || body.full_name,
      lastName: lastName ?? "",
      firstNameEn: rest.join(" ") || body.full_name,
      lastNameEn: lastName ?? "",
      nationalId: body.national_id,
      gender: "MALE",
      dateOfBirth: body.date_of_birth,
      bloodType: "",
      nationality: "",
      mobilePrimary: body.mobile_primary,
      emergencyContactName: "",
      emergencyContactMobile: "",
      addressLine1: "",
      joinDate: body.join_date,
      employeeType: "PROBATION",
      status: "PROBATION",
      plantId: body.plant_id,
      plantName: "Plant 1 — Heavy Assembly",
      deptId: body.department_id,
      deptName: "Machining & Stamping",
      lineId: body.line_id ?? "",
      lineName: "",
      shiftGroup: "Morning Shift (A)",
      grade: "L1",
      basicWageMonthly: body.basic_wage_monthly,
      overtimeHourlyRate: Math.round(body.basic_wage_monthly / 130),
      certifications: [],
      contracts: [],
      positionHistory: [],
      bankAccounts: [],
      documents: [],
      disciplinaryRecords: [],
      auditLogs: [
        { id: "audit-" + Date.now(), action: "CREATE", changedBy: "HR_ADMIN", timestamp: new Date().toISOString(), ipAddress: "127.0.0.1" },
      ],
    };
    workforceDb.insert(newEmployee);
    return ok({ id: newEmployee.id, emp_code: newEmployee.empCode });
  }),

  http.get(`${BASE}/employees/:id/positions`, ({ params }) => ok({ data: workforceDb.positions(params.id as string) })),

  http.post(`${BASE}/employees/:id/positions`, async ({ params, request }) => {
    const body = (await request.json()) as CreatePositionChangeRequest;
    if (!body.change_reason?.trim()) return fail("change_reason is required", 400, 422);
    const updated = workforceDb.addPositionChange(params.id as string, body);
    if (!updated) return fail("Employee not found", 404, 404);
    return ok({ id: "pos-" + Date.now() });
  }),

  http.get(`${BASE}/employees/:id/contracts`, ({ params }) => ok({ data: workforceDb.contracts(params.id as string) })),

  http.get(`${BASE}/employees/:id/bank-accounts`, ({ params, request }) => {
    const url = new URL(request.url);
    const unmask = url.searchParams.get("unmask") === "true";
    return ok({ data: workforceDb.bankAccounts(params.id as string, unmask) });
  }),

  http.get(`${BASE}/employees/:id/documents`, ({ params }) => ok({ data: workforceDb.documents(params.id as string) })),

  http.get(`${BASE}/employees/:id/documents/:docId/download`, () =>
    ok({ url: "https://mock-s3.example.com/presigned/doc?sig=mock", expires_in_seconds: 30 })
  ),

  http.get(`${BASE}/employees/:id/photo`, ({ params }) => {
    const emp = workforceDb.get(params.id as string);
    if (!emp) return fail("Employee not found", 404, 404);
    if (!emp.photoUrl) return fail("Employee has no photo", 404, 404);
    return ok({ url: emp.photoUrl, expires_in: 30 });
  }),

  http.post(`${BASE}/employees/:id/photo`, async ({ params, request }) => {
    const emp = workforceDb.get(params.id as string);
    if (!emp) return fail("Employee not found", 404, 404);
    try {
      const formData = await request.formData();
      const file = formData.get("file");
      if (file instanceof File) {
        const dataUrl = await fileToDataUrl(file);
        emp.photoUrl = dataUrl;
      }
    } catch {
      // ignore
    }
    return ok({ id: emp.id });
  }),

  http.get(`${BASE}/employees/:id/disciplinary-records`, ({ params }) => {
    const { records, escalationFlagged } = workforceDb.disciplinaryRecords(params.id as string);
    return ok({ data: records, escalation_flagged: escalationFlagged });
  }),

  http.post(`${BASE}/employees/:id/disciplinary-records`, async ({ params, request }) => {
    const body = (await request.json()) as CreateDisciplinaryRecordRequest;
    if (!body.violation_summary?.trim()) return fail("violation_summary is required", 400, 422);

    const employee = workforceDb.get(params.id as string);
    if (!employee) return fail("Employee not found", 404, 404);

    const referenceNo = `${body.record_type.slice(0, 4)}/${new Date().getFullYear()}/${employee.deptName.slice(0, 3).toUpperCase()}/${Math.floor(100 + Math.random() * 900)}`;
    const record = {
      id: "disc-" + Date.now(),
      referenceNo,
      incidentDate: body.incident_date,
      type: body.record_type,
      severity: body.severity ?? "MEDIUM",
      description: body.violation_summary,
      issuedBy: "HR_ADMIN",
      status: "UNDER_INVESTIGATION",
    };
    workforceDb.addDisciplinaryRecord(employee.id, record);
    return ok({ id: record.id, reference_no: record.referenceNo, escalation_flagged: false });
  }),

  http.post(`${BASE}/employees/:id/terminate`, async ({ params, request }) => {
    const forbidden = requireRole(request, ["HR_ADMIN"]);
    if (forbidden) return forbidden;
    const body = (await request.json()) as { termination_reason: string };
    if (!body.termination_reason || body.termination_reason.length < 20) {
      return fail("termination_reason must be at least 20 characters", 400, 422);
    }
    const updated = workforceDb.terminate(params.id as string, body.termination_reason);
    if (!updated) return fail("Employee not found", 404, 404);
    return ok({ id: updated.id, employee_status: updated.status });
  }),

  http.post(`${BASE}/employees/:id/reinstate`, async ({ params, request }) => {
    const forbidden = requireRole(request, ["HR_ADMIN"]);
    if (forbidden) return forbidden;
    const body = (await request.json()) as { reason: string };
    if (!body.reason || !body.reason.trim()) {
      return fail("Reinstatement reason is required", 400, 422);
    }
    const updated = workforceDb.reinstate(params.id as string, body.reason);
    if (!updated) return fail("Employee not found", 404, 404);
    return ok({ id: updated.id, employee_status: updated.status });
  }),

  http.get(`${BASE}/employees/:id/code-history`, ({ params }) => {
    const emp = workforceDb.get(params.id as string);
    if (!emp) return fail("Employee not found", 404, 404);
    return ok({ data: [{ emp_code: emp.empCode, valid_from: emp.joinDate, change_reason: "INITIAL_ASSIGN" }] });
  }),

  http.get(`${BASE}/employees/:id/audit-log`, ({ params, request }) => {
    const url = new URL(request.url);
    const action = url.searchParams.get("action") ?? "";
    const fromDate = url.searchParams.get("from_date") ?? "";
    const toDate = url.searchParams.get("to_date") ?? "";
    let entries = workforceDb.employeeAuditLog(params.id as string);
    if (action) entries = entries.filter((e) => e.action === action);
    if (fromDate) entries = entries.filter((e) => e.changed_at.slice(0, 10) >= fromDate);
    if (toDate) entries = entries.filter((e) => e.changed_at.slice(0, 10) <= toDate);
    return ok({ data: entries, meta: { page: 1, page_size: entries.length, total: entries.length, total_pages: 1 } });
  }),

  http.get(`${BASE}/settings/employee-code-config`, () =>
    ok({ scheme: "PREFIX_GLOBAL_NUMBER", static_prefix: "EMP", number_digit_length: 5, separator: "-", transfer_line_change_emp_code: true })
  ),

  http.get(`${BASE}/payment-settings`, () => ok({ data: workforceDb.getPaymentSettings() })),

  http.post(`${BASE}/payment-settings`, async ({ request }) => {
    const body = (await request.json()) as PaymentSettingCreateRequest;
    const created = workforceDb.addPaymentSetting({
      code: body.code,
      name: body.name,
      category: body.category,
      calc_type: body.calc_type,
      is_required: body.is_required,
      formula_version: body.calc_type === "FORMULA" ? 1 : undefined,
      is_active: true,
    });
    return ok({ id: created.id });
  }),

  http.get(`${BASE}/audit-log`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Number(url.searchParams.get("page_size") ?? 50);
    const entries = workforceDb.globalAuditLog();
    const start = (page - 1) * pageSize;
    const pageItems = entries.slice(start, start + pageSize);
    return ok({
      data: pageItems,
      meta: { page, page_size: pageSize, total: entries.length, total_pages: Math.max(1, Math.ceil(entries.length / pageSize)) },
    });
  }),

  http.get(`${BASE}/org/plants`, () => {
    const demo = getPlantOperational(DEMO_PLANT_ID);
    return ok({
      data: [
        { id: DEMO_PLANT_ID, ...demo, headcount: 3 },
        { id: "plant-2", name: "Plant 2 — Electronics & SMT", code: "PU2", headcount: 1 },
      ],
    });
  }),

  http.get(`${BASE}/org/departments`, () =>
    ok({
      data: getDepartments().map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        plant_id: d.plant_id,
        plant: plantRef(d.plant_id),
        parent_department_id: d.parent_department_id,
        authorized_headcount: d.authorized_headcount,
        is_active: d.is_active,
      })),
    })
  ),

  http.post(`${BASE}/org/departments`, async ({ request }) => {
    const forbidden = requireRole(request, ["HR_ADMIN", "SYSTEM_ADMIN"]);
    if (forbidden) return forbidden;

    const body = (await request.json()) as Partial<DepartmentRow>;
    if (!body.plant_id || !plantRef(body.plant_id)) {
      return fail("selected plant does not exist", 422, 422);
    }
    const rows = getDepartments();
    if (rows.some((d) => d.code === body.code)) {
      return fail("a department with this code already exists", 409, 409);
    }

    const created: DepartmentRow = {
      id: "dept-" + Date.now(),
      code: body.code ?? "",
      name: body.name ?? "",
      plant_id: body.plant_id,
      parent_department_id: body.parent_department_id || undefined,
      authorized_headcount: body.authorized_headcount,
      is_active: body.is_active ?? true,
    };
    setDepartments([created, ...rows]);
    return ok({ id: created.id });
  }),

  http.patch(`${BASE}/org/departments/:id`, async ({ request, params }) => {
    const forbidden = requireRole(request, ["HR_ADMIN", "SYSTEM_ADMIN"]);
    if (forbidden) return forbidden;

    const body = (await request.json()) as Partial<DepartmentRow>;
    if (!body.plant_id || !plantRef(body.plant_id)) {
      return fail("selected plant does not exist", 422, 422);
    }
    const rows = getDepartments();
    const idx = rows.findIndex((d) => d.id === params.id);
    if (idx === -1) return fail("department not found", 404, 404);
    if (rows.some((d) => d.code === body.code && d.id !== params.id)) {
      return fail("a department with this code already exists", 409, 409);
    }

    rows[idx] = {
      ...rows[idx],
      code: body.code ?? rows[idx].code,
      name: body.name ?? rows[idx].name,
      plant_id: body.plant_id,
      parent_department_id: body.parent_department_id || undefined,
      authorized_headcount: body.authorized_headcount,
      is_active: body.is_active ?? rows[idx].is_active,
    };
    setDepartments(rows);
    return ok({ id: params.id as string });
  }),

  http.get(`${BASE}/positions`, () =>
    ok({
      data: [
        { id: "pos-1", name: "Senior Sewing Line Technician", other_name: "អ្នកបច្ចេកទេសខ្សែសង្វាក់ដេរ", default_basic_wage_monthly: 280.0, default_position_bonus: 30.0, evaluation_score_standard: 85.0 },
        { id: "pos-2", name: "Fabric Laser Cutting Specialist", other_name: "អ្នកជំនាញកាត់ឡាស៊ែរសំពត់", default_basic_wage_monthly: 320.0, default_position_bonus: 40.0, evaluation_score_standard: 90.0 },
        { id: "pos-3", name: "Garment Quality Inspector", other_name: "អ្នកត្រួតពិនិត្យគុណភាពសម្លៀកបំពាក់", default_basic_wage_monthly: 250.0, default_position_bonus: 25.0, evaluation_score_standard: 80.0 },
        { id: "pos-4", name: "Warehouse & Materials Officer", other_name: "បុគ្គលិកឃ្លាំងនិងសម្ភារៈ", default_basic_wage_monthly: 260.0, default_position_bonus: 20.0, evaluation_score_standard: 75.0 },
        { id: "pos-5", name: "HR & Compliance Specialist", other_name: "អ្នកជំនាញធនធានមនុស្សនិងអនុឡោមភាព", default_basic_wage_monthly: 450.0, default_position_bonus: 50.0, evaluation_score_standard: 95.0 },
      ],
    })
  ),
  http.post(`${BASE}/positions`, () => ok({ id: "pos-" + Date.now() })),
  http.patch(`${BASE}/positions/:id`, ({ params }) => ok({ id: params.id })),
  http.delete(`${BASE}/positions/:id`, ({ params }) => ok({ id: params.id })),

  http.get(`${BASE}/skills`, () =>
    ok({
      data: [
        { id: "sk-1", name: "Automated Laser Cutting", other_name: "ការកាត់ឡាស៊ែរស្វ័យប្រវត្តិ", default_skill_bonus: 25.0 },
        { id: "sk-2", name: "Heavy Sewing Machine Operation", other_name: "ការប្រតិបត្តិការម៉ាស៊ីនដេរធ្ងន់", default_skill_bonus: 20.0 },
        { id: "sk-3", name: "Textile Quality Inspection", other_name: "ការត្រួតពិនិត្យគុណភាពវាយនភណ្ឌ", default_skill_bonus: 15.0 },
        { id: "sk-4", name: "Industrial Pattern Grading", other_name: "ការតម្រៀបគំរូឧស្សាហកម្ម", default_skill_bonus: 30.0 },
      ],
    })
  ),
  http.post(`${BASE}/skills`, () => ok({ id: "sk-" + Date.now() })),
  http.patch(`${BASE}/skills/:id`, ({ params }) => ok({ id: params.id })),
  http.delete(`${BASE}/skills/:id`, ({ params }) => ok({ id: params.id })),

  http.get(`${BASE}/grades`, () =>
    ok({
      data: [
        { id: "grade-L1", name: "L1 — Entry Apprentice", other_name: "កម្រិត L1", point: 100 },
        { id: "grade-L2", name: "L2 — Junior Operator", other_name: "កម្រិត L2", point: 200 },
        { id: "grade-L3", name: "L3 — Senior Operator", other_name: "កម្រិត L3", point: 300 },
        { id: "grade-L4", name: "L4 — Line Supervisor", other_name: "កម្រិត L4", point: 400 },
        { id: "grade-L5", name: "L5 — Master Specialist", other_name: "កម្រិត L5", point: 500 },
      ],
    })
  ),
  http.post(`${BASE}/grades`, () => ok({ id: "grade-" + Date.now() })),
  http.patch(`${BASE}/grades/:id`, ({ params }) => ok({ id: params.id })),
  http.delete(`${BASE}/grades/:id`, ({ params }) => ok({ id: params.id })),

  http.get(`${BASE}/employees/duplicates`, () => ok({ data: [], meta: { page: 1, page_size: 50, total: 0, total_pages: 1 } })),

  http.post(`${BASE}/employees/duplicates/:id/resolve`, ({ params }) => ok({ id: params.id, status: "RESOLVED" })),

  http.post(`${BASE}/employees/bulk-import`, () => ok({ job_id: "job-" + Date.now() })),

  http.get(`${BASE}/employees/bulk-import/:jobId`, ({ params }) =>
    ok({
      job_id: params.jobId,
      status: "COMPLETED",
      total_rows: 48,
      processed_rows: 48,
      success_count: 47,
      error_count: 1,
      completed_at: new Date().toISOString(),
    })
  ),

  http.patch(`${BASE}/plants/:id`, async ({ params, request }) => {
    const id = params.id as string;
    const body = (await request.json()) as Partial<{ code: string; name: string; address: string; timezone: string; is_active: boolean }>;
    const current = getPlantOperational(id);
    setPlantOperational(id, { ...current, ...body });
    return ok({ id });
  }),

  http.get(`${BASE}/plants/:id/registration`, ({ params }) => ok(getRegistration(params.id as string))),

  http.put(`${BASE}/plants/:id/registration`, async ({ params, request }) => {
    const id = params.id as string;
    const body = (await request.json()) as Record<string, unknown>;
    const updated: Record<string, unknown> = { ...getRegistration(id), ...body, updated_at: new Date().toISOString() };
    setRegistration(id, updated);
    // Mirror the real backend's Put() behavior of syncing name/address back onto the parent plant.
    const op = getPlantOperational(id);
    setPlantOperational(id, {
      ...op,
      name: (body.legal_name as string) || op.name,
      address: (body.address as string) || op.address,
    });
    return ok({ id: (updated.id as string) || "reg-1", plant_id: id });
  }),

  http.post(`${BASE}/plants/:id/registration/logo`, async ({ params, request }) => {
    const id = params.id as string;
    let logoUrl = DEFAULT_LOGO_URL;
    try {
      const formData = await request.formData();
      const file = formData.get("file");
      if (file instanceof File) logoUrl = await fileToDataUrl(file);
    } catch {
      // fall through to default stock photo if formData parsing fails
    }
    setPlantLogo(id, logoUrl);
    const reg = getRegistration(id);
    setRegistration(id, { ...reg, logo_url: logoUrl });
    return ok({ logo_url: logoUrl });
  }),

  http.get(`${BASE}/plants/:id/registration/logo`, ({ params }) =>
    ok({ url: getPlantLogo(params.id as string) ?? DEFAULT_LOGO_URL, expires_at: new Date(Date.now() + 3600000).toISOString() })
  ),

  http.get(`${BASE}/plants/:id/payroll-currency`, ({ params }) => {
    const id = params.id as string;
    const current = getCurrencyHistory(id).find((row) => !row.valid_to);
    if (!current) return ok({ plant_id: id });
    return ok({ ...current, plant_id: id });
  }),

  http.get(`${BASE}/plants/:id/payroll-currency/history`, ({ params }) =>
    ok({ items: getCurrencyHistory(params.id as string).map((row) => ({ ...row, plant_id: params.id as string })) })
  ),

  http.put(`${BASE}/plants/:id/payroll-currency`, async ({ params, request }) => {
    const id = params.id as string;
    const body = (await request.json()) as {
      primary_currency: string;
      secondary_currency: string;
      exchange_rate: number;
      valid_from: string;
      change_reason?: string;
    };
    const history = getCurrencyHistory(id);
    const openRow = history.find((row) => !row.valid_to);
    if (openRow) {
      const closeDate = new Date(body.valid_from);
      closeDate.setDate(closeDate.getDate() - 1);
      openRow.valid_to = closeDate.toISOString().split("T")[0];
    }
    const newID = `currency-${history.length}`;
    history.unshift({
      id: newID,
      primary_currency: body.primary_currency,
      secondary_currency: body.secondary_currency,
      exchange_rate: body.exchange_rate,
      valid_from: body.valid_from,
      change_reason: body.change_reason,
      created_at: new Date().toISOString(),
    });
    setCurrencyHistory(id, history);
    return ok({ id: newID });
  }),

  // settings/profile intentionally has NO mock handler (same reasoning as
  // meal-allowance-payment/lunch-allowance-payment/exceed-overtime-payment above) — it now has a
  // real backend table + endpoints, so requests must fall through to the real network. A stale
  // mock here would permanently shadow the real backend and make the alert-days/contract-end-
  // pattern Save silently no-op forever.

  http.get(`${BASE}/settings/attendance`, () =>
    ok({
      flexible_shift: false,
      compliance_flag_normal_day: true,
      compliance_flag_sunday: true,
      compliance_flag_holiday: true,
      employee_accommodations_can_calculate_overtime: false,
      second_day_becomes_first_if_month_starts_on_day_off_or_holiday: false,
      auto_clear_attendance_log_after_download: false,
      allowance_employee_used_annual_leave_over_annual_leave_balance: false,
    })
  ),
  http.put(`${BASE}/settings/attendance`, () => ok({ status: "success" })),

  // meal-allowance-payment / lunch-allowance-payment / exceed-overtime-payment intentionally have
  // NO mock handlers here (unlike their siblings above) — migration 000043 landed real backend
  // tables + endpoints for these, so requests must fall through to the real network like
  // maternity-leave-payment/annual-leave-payment/seniority-payment already do. A stale mock handler
  // here would permanently shadow the real backend (MSW claims any matching request before it ever
  // reaches the network), making Save silently no-op forever regardless of backend fixes — that's
  // exactly the "can't update is_separated" bug this comment is here to prevent regressing.

  http.get(`${BASE}/settings/contract-severance`, () =>
    ok({
      is_separate: true,
      last_salary_included: true,
      probation_severance_enabled: false,
      contract_severance_enabled: true,
      include_termination_payment: true,
      separated_meal_allowance_included: false,
      separated_lunch_allowance_included: false,
      separated_annual_leave_included: false,
      separated_maternity_leave_included: false,
    })
  ),
  http.put(`${BASE}/settings/contract-severance`, () => ok({ status: "success" })),
];
