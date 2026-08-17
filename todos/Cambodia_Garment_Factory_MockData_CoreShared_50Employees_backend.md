# Cambodia Garment Factory Mock Data — Core-Shared Master Data + 50 Employees

Technical specification and micro-task breakdown for expanding `backend/manifest/sql/seed/dev_seed.sql`
from its current thin fixture (1 plant, 1 department, 1 line, 1 shift, 1 grade, 1 union, 2 employment
contract types, 0 positions/skills/leave types, 2 employees) into a realistic **Cambodia garment
factory** dataset: a full core-shared master data catalog plus 50 employees, for local dev/demo/testing.

Run via `go run ./hack/seed` (dev-only — refuses to run against `APP_ENV=staging|prod`). The file is
idempotent (`ON CONFLICT ... DO NOTHING`, keyed on fixed UUIDs), wrapped in a single
`BEGIN`/`COMMIT`, and must `SET LOCAL app.current_tenant` before any insert (every tenant-scoped
table has `FORCE ROW LEVEL SECURITY` — see migration `000020`).

---

## 0. Baseline Fixed This Session

- [x] `dev_seed.sql` had a missing `ON CONFLICT (id) DO NOTHING;` terminator between the
      `employee_code_history` insert and the `tbl_biometric_device` insert — fixed and verified.
- [x] Migrations 44–50 applied cleanly.

---

## 1. Problem Overview & Requirements

1. **Master data internally consistent**: Plant, department, line, shift, grade, and position nesting correctly linked.
2. **Cambodia garment-specific**: Phnom Penh SEZ Plant 1, Garment Sewing Floors 1 & 2, Fabric Cutting & Spreading, Quality Assurance, Finishing & Packing, Raw Fabric Warehouse, Maintenance, HR/Payroll, Security.
3. **50 Employees**: Heavy female garment sewing operator distribution (~80%), realistic DOBs, NSSF numbers, Cambodian national ID SHA-256 hashes, badge numbers, and contracts.
4. **Idempotency**: All `INSERT` statements utilize `ON CONFLICT DO NOTHING` or `DO UPDATE`.

---

## 2. Micro-Task Breakdown

### Phase 1: Core-Shared Master Data Catalog

- [x] **Task 1.1: Plant** — Phnom Penh SEZ Plant 1 (`PP1`, `Asia/Phnom_Penh`).
- [x] **Task 1.2: Departments** — 8 garment factory departments (Sewing Floors 1 & 2, Cutting, QA, Finishing, Warehouse, Maintenance, HR).
- [x] **Task 1.3: Production Lines** — 8 production lines (Sewing Lines A–D, Cutting Bay 1, QA Station 1, Packing Line 1, Receiving Bay 1).
- [x] **Task 1.4: Positions (`tbl_position`)** — 10 positions with wages and bonuses.
- [x] **Task 1.5: Grades (`tbl_grade`)** — 5 grades (L1 to L5).
- [x] **Task 1.6: Skills (`tbl_skill`)** — 6 garment stitching/cutting/maintenance skills.
- [x] **Task 1.7: Shifts (`tbl_shift`)** — 3 shifts (Day SH-01, Night SH-02, Overtime SH-03).
- [x] **Task 1.8: Employment Contract Types (`tbl_employment_contract`)** — PERMANENT, PROBATION, FDC (Fixed Duration Contract).
- [x] **Task 1.9: Unions (`tbl_union`)** — Free Trade Union of Workers of Kingdom of Cambodia (FTUWKC).
- [x] **Task 1.10: Biometric Devices (`tbl_biometric_device`)** — 4 biometric turnstiles/facial terminals.
- [x] **Task 1.11: Leave Types (`tbl_leave_type`)** — 5 statutory leave types (AL, SL, ML, SPL, UL).

### Phase 2: 52 Employee Mock Records

- [x] **Task 2.1: Distribution plan** — ~80% female sewing operators, line supervisors, QA, warehouse, maintenance, HR.
- [x] **Task 2.2: Identity fields** — Cambodian names, NSSF numbers, SHA-256 national ID hashes.
- [x] **Task 2.3: Employment fields** — Sequential emp codes (`EMP-00001` to `EMP-00052`), unique badge numbers, USD currency.
- [x] **Task 2.4: Org placement & hierarchy** — Correct department/line/shift/grade/position FK links.
- [x] **Task 2.5: `employee_code_history`** — `INITIAL_ASSIGN` history records for all 52 employees.

---

## 3. Verification Plan

- [x] `go run ./hack/seed` executed successfully: `seed applied`.
- [x] `go run ./hack/seed` executed second time (idempotency check): `seed applied` with 0 errors.
- [x] Database counts verified via SQL query:
  - `employees`: **52**
  - `departments`: **8**
  - `production_lines`: **8**
  - `tbl_position`: **10**
  - `tbl_grade`: **5**
  - `tbl_skill`: **6**
  - `tbl_shift`: **3**
  - `tbl_leave_type`: **5**
  - `tbl_biometric_device`: **4**
- [x] `go test ./internal/logic/workforce/...`: **PASS**
- [x] `npx tsc --noEmit`: **PASS (0 errors)**
- [x] `npm run lint`: **PASS (0 errors)**
