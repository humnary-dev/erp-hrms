# MOD-01 · HRM Workforce Module
**System:** Factory HRMS · Manufacturing-Grade  
**Module ID:** MOD-01  
**Module Name:** Human Resource Management — Workforce Registry  
**Version:** 1.1 (Terminology: worker → employee)  
**Status:** Blueprint · Ready for Development  
**Depends on:** None (this is the root module — all other modules depend on it)  
**Consumed by:** MOD-02 Roster · MOD-03 T&A · MOD-04 Payroll · MOD-05 Compliance · MOD-07 ESS

---

## 1. MODULE OVERVIEW

### 1.1 Purpose

MOD-01 is the **single source of truth for every person in the facility**. It owns the Employee Master Record — the canonical identity that every other module references by Employee ID. No other module creates, duplicates, or shadows this record.

If payroll needs an employee's grade, it reads from MOD-01.
If the roster needs an employee's shift group, it reads from MOD-01.
If compliance needs an employee's department, it reads from MOD-01.

This dependency direction is strictly one-way: MOD-01 never reads from other modules.

### 1.2 Scope

| In Scope | Out of Scope |
|---|---|
| Employee identity & PII management | Shift assignment (→ MOD-02) |
| Position & compensation history | Clock-in / attendance (→ MOD-03) |
| Org chart & reporting lines | Payroll calculation (→ MOD-04) |
| Document vault | Certification tracking (→ MOD-05) |
| Biometric enrollment status | Leave balance calculation (→ MOD-07) |
| Headcount vs. authorized positions | Production / MES data (→ MOD-06) |
| Bulk import & duplicate detection | |

### 1.3 User Roles for This Module

| Role | Access Level | Can Do |
|---|---|---|
| HR_ADMIN | Full read + write | Create, edit, terminate, bulk import, export |
| HR_OFFICER | Limited write | Create new employees, update non-compensation fields |
| PAYROLL_MANAGER | Read-only (selected fields) | View grade, bank account |
| SUPERVISOR | Read-only (own team only) | View team members' names, dept, contact |
| PLANT_MANAGER | Read-only (plant scope) | View headcount, org structure |
| EMPLOYEE | Read-only (own record) | View own PII via ESS — cannot see others |
| SYSTEM_ADMIN | Full + config | Manage field definitions, import templates |

---

## 2. INFORMATION ARCHITECTURE

### 2.1 Navigation Tree (MOD-01 Scope Only)

- 👥 **WORKFORCE** `[Alt+1]`
  - **Employee Registry**
    - All Employees (Master List) — default landing screen
    - Add New Employee — single-record creation form
    - Bulk Import — CSV / Excel upload with mapping wizard
    - Duplicate Detection Queue — unresolved merge candidates
    - Terminated / Archive — read-only historical records
  - **Employee Profile** ← opens on row select from registry
    - Tab 1: Personal & PII
      - Identity Details (First Name, Last Name, First Name In English, Last Name In English, Date Of Birth, National ID, Gender, Blood Type, Nationality, Marital Status, Address Of Birth, Address Of Current, Education Degree, Education Major)
      - Contact Details (Mobile, Emergency Contact, Address)
      - Employment Meta (Join Date, Probation End, Employee Type, Shift, Department, Position)
      - Biometric Enrollment Status
    - Tab 2: Contract History
      - Current Contract Card (Contract Type, From Date, To Date, Status)
      - Can reprint each contract, pass, fail, and delete 
    - Tab 3: Position & Compensation History
      - Current Position Card (Plant, Dept, Line, Grade, Shift)
      - Position Change Log (effective-dated history table)
      - Payment Settings (assigned pay components & values — effective-dated)
      - Bank Account Details (split payment configuration)
    - Tab 4: Org Chart Matrix
      - Reporting-line tree (who reports to whom)
      - Lateral peers in same dept/line
    - Tab 5: Document Vault
      - Required document checklist with status (uploaded / missing / expired)
      - Document list (scan preview, upload date, expiry if applicable)
      - Download / re-upload actions
    - Tab 6: Disciplinary Records
      - Record count by type (Verbal / Written / Show Cause / Suspension / Termination Notice)
      - Disciplinary history table (date, type, severity, violation, reference no., issued by, status)
      - Scanned hard-copy attachment per record (upload / view via Document Vault)
      - New Disciplinary Record form (with scan capture/upload)
  - **Org Structure**
    - Department Tree (drag-to-restructure)
    - Plant / Cost Center Map
    - Reporting Line Editor
    - Headcount vs. Authorized Positions (by dept/plant)

---

## 3. DATA MODEL

### 3.1 Core Entity: `employees`

> **Naming note:** `emp_code` holds the human-readable identifier (e.g. `EMP-00412`).
> Child tables use `employee_id UUID` as the foreign key to `employees.id` (UUID primary key),
> keeping FK naming clean and unambiguous.
>
> **Stability warning:** unlike `id`, `emp_code` is **not guaranteed immutable** — tenants on a
> line-scoped code scheme (Section 5.1) can have it regenerate on transfer. Every other module,
> integration event, and FK **must** key off `employees.id`, never off `emp_code`. See Section 5.1.
>
> **Compensation & contract model:** the old fixed `employee_type` enum (`PERMANENT` / `PROBATION` /
> `CONTRACT` / `TEMP` / `APPRENTICE` / `AGENCY`) has been replaced by `employment_contract_id`, a FK
> to `tbl_employment_contract` — a contract-type master table that drives contract duration and
> default basic salary but, like `tbl_nationality` below, is referenced throughout this document
> without yet having its own column table defined here (see Section 3.15's note on
> `tbl_employment_contract`). `basic_wage_monthly` / `overtime_basic_wage_monthly` are denormalized
> current-value columns kept on `employees` for read speed; `position_history` (Section 3.3) is the
> effective-dated source of truth for both and must be read directly whenever resolving a wage as of
> a date other than "today."

```sql
CREATE TABLE employees (
  -- Identity
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  emp_code              VARCHAR(30)   NOT NULL,  -- rendered per tenant's employee_code_config (3.2); unique per tenant, not globally
  emp_code_seq_no       INTEGER       NOT NULL,  -- numeric portion embedded in emp_code, kept separate from any line-derived prefix
  badge_no              VARCHAR(8)    NOT NULL UNIQUE,  -- 14412
  national_id           VARCHAR(20)   NOT NULL,         -- encrypted at rest (AES-256)
  national_id_hash      VARCHAR(64)   NOT NULL UNIQUE,  -- SHA-256 for duplicate detection

  -- Personal
  full_name             VARCHAR(120)  NOT NULL,
  preferred_name        VARCHAR(60),
  date_of_birth         DATE          NOT NULL,
  gender                VARCHAR(20),
  blood_type            VARCHAR(5),
  photo_url             TEXT,                           -- encrypted S3 / blob reference

  -- Contact
  mobile_primary        VARCHAR(20)   NOT NULL,
  mobile_secondary      VARCHAR(20),
  emergency_contact_name VARCHAR(80),
  emergency_contact_mobile VARCHAR(20),
  address_line1         VARCHAR(120),
  address_line2         VARCHAR(80),
  city                  VARCHAR(60),
  state                 VARCHAR(60),
  postal_code           VARCHAR(10),

  -- Employment
  employment_contract_id UUID         REFERENCES tbl_employment_contract(id),  -- replaces the old employee_type enum; drives contract duration and default basic salary (tbl_employment_contract not yet defined — see Section 3.15 note)
  basic_wage_monthly    DECIMAL(12,2),  -- denormalized current value; source of truth is position_history (3.3)
  overtime_basic_wage_monthly DECIMAL(12,2),  -- nullable OT-specific override; denormalized, source of truth is position_history (3.3)
  join_date             DATE          NOT NULL,
  probation_end_date    DATE,
  employee_status       VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE' CHECK (employee_status IN ('ACTIVE','PROBATION','SUSPENDED','TERMINATED')),
  labor_book_no         VARCHAR(30),
  pay_frequency         VARCHAR(10)   NOT NULL DEFAULT 'MONTHLY' CHECK (pay_frequency IN ('MONTHLY','WEEKLY','BIWEEKLY')),  -- moved from old compensation_history (employee-level, not per pay-line)
  currency              CHAR(3)       NOT NULL DEFAULT 'USD',  -- moved from old compensation_history
  nationality_id        UUID          REFERENCES tbl_nationality(id),  -- tbl_nationality not yet defined as its own table here (referenced but undefined, same as tbl_employment_contract)

  -- Current assignment (denormalized for read speed — source of truth is position_history)
  plant_id              UUID          REFERENCES plants(id),
  department_id         UUID          REFERENCES departments(id),
  line_id               UUID          REFERENCES production_lines(id),
  shift_id              UUID          REFERENCES tbl_shift(id),
  grade_id              UUID          REFERENCES tbl_grade(id),
  reports_to_id         UUID          REFERENCES employees(id),
  hazardous_duty_flag   BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Biometric
  biometric_enrolled    BOOLEAN       NOT NULL DEFAULT FALSE,
  biometric_enrolled_at TIMESTAMPTZ,
  biometric_method      VARCHAR(20),  -- FINGERPRINT, FACE, RFID, PIN

  -- Audit
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by            UUID          NOT NULL REFERENCES users(id),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by            UUID          NOT NULL REFERENCES users(id),
  tenant_id             UUID          NOT NULL REFERENCES tenants(id),

  -- Soft delete / archive
  is_archived           BOOLEAN       NOT NULL DEFAULT FALSE,
  archived_at           TIMESTAMPTZ,
  archived_by           UUID          REFERENCES users(id)
);

-- Indexes for common query patterns
CREATE UNIQUE INDEX idx_employees_emp_code_tenant ON employees(tenant_id, emp_code);
CREATE INDEX idx_employees_badge_no    ON employees(badge_no);
CREATE INDEX idx_employees_plant_dept  ON employees(plant_id, department_id);
CREATE INDEX idx_employees_status      ON employees(employee_status) WHERE is_archived = FALSE;
CREATE INDEX idx_employees_tenant      ON employees(tenant_id);
CREATE INDEX idx_employees_nat_id_hash ON employees(national_id_hash);
```

### 3.2 Employee Code Configuration, Counters & History

Each tenant chooses one `emp_code` generation scheme (Section 5.1). These tables hold that
choice, the sequence counters it depends on, and a full history of any code changes.

Down to 3 schemes now — a previously considered fourth combination (a line-derived prefix paired
with a single tenant-wide, not per-line, counter) added a distinct `employee_code_counters` shape
for a combination no factory actually asked for, and has been dropped rather than carried as unused
surface.

`transfer_line_change_emp_code` only matters under `PREFIX_LINE_SCOPED_NUMBER` — the other two
schemes have no line-derived component for a transfer to regenerate. Default `true` (today's
behavior): a production-line transfer closes the employee's current `employee_code_history` row and
opens a new one against the destination line's counter (`change_reason = LINE_TRANSFER_REGEN`).
`false` keeps the employee's `emp_code` fixed across line transfers instead.

```sql
CREATE TABLE employee_code_config (
  tenant_id             UUID          PRIMARY KEY REFERENCES tenants(id),
  scheme                VARCHAR(30)   NOT NULL DEFAULT 'PREFIX_GLOBAL_NUMBER' CHECK (scheme IN
                        ('NUMBER_ONLY','PREFIX_GLOBAL_NUMBER','PREFIX_LINE_SCOPED_NUMBER')),
  static_prefix         VARCHAR(20)   DEFAULT 'EMP',  -- used by PREFIX_GLOBAL_NUMBER only
  number_digit_length   SMALLINT      NOT NULL DEFAULT 5,  -- 4 or 5 — zero-padded width of the numeric portion
  separator             VARCHAR(3)    NOT NULL DEFAULT '-',
  transfer_line_change_emp_code BOOLEAN NOT NULL DEFAULT TRUE,  -- under PREFIX_LINE_SCOPED_NUMBER, whether a line transfer regenerates emp_code; no-op under the other two schemes — see note above
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by            UUID          REFERENCES users(id)
);

-- Sequence counters. line_id NULL = tenant-wide counter (NUMBER_ONLY / PREFIX_GLOBAL_NUMBER).
-- line_id set = per-line counter (PREFIX_LINE_SCOPED_NUMBER only).
CREATE TABLE employee_code_counters (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID          NOT NULL REFERENCES tenants(id),
  line_id       UUID          REFERENCES production_lines(id),
  last_seq_no   INTEGER       NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_codecounter_tenant_global ON employee_code_counters(tenant_id) WHERE line_id IS NULL;
CREATE UNIQUE INDEX idx_codecounter_tenant_line    ON employee_code_counters(tenant_id, line_id) WHERE line_id IS NOT NULL;

-- Every emp_code an employee has ever held (needed because line-scoped schemes regenerate it — see 5.1)
CREATE TABLE employee_code_history (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID          NOT NULL REFERENCES employees(id),
  emp_code        VARCHAR(30)   NOT NULL,
  line_id         UUID          REFERENCES production_lines(id),  -- line context at time this code was assigned
  valid_from      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  valid_to        TIMESTAMPTZ,                                    -- NULL = current code
  change_reason   VARCHAR(30)   NOT NULL DEFAULT 'INITIAL_ASSIGN' CHECK (change_reason IN
                  ('INITIAL_ASSIGN','LINE_TRANSFER_REGEN')),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_emp_code_history_current ON employee_code_history(employee_id) WHERE valid_to IS NULL;
CREATE INDEX idx_emp_code_history_lookup ON employee_code_history(tenant_id, emp_code);
```

### 3.3 Position History: `position_history`

Effective-dated. On every position change, the previous row's `valid_to` is closed
(`change_date - 1`) and a new row opened — never mutate in place. This table is also the historized
source of truth for `basic_wage_monthly` / `overtime_basic_wage_monthly`: a wage adjustment closes
the current row and opens a new one the same way a transfer or promotion does, so current org
placement and current comp share one history/query path instead of wage changes silently
overwriting the flat `employees` columns (Section 3.1) with no trail. Resolving either wage as of a
given date (not "today") is `SELECT ... WHERE employee_id = ? AND valid_from <= :apply_date ORDER
BY valid_from DESC LIMIT 1` — no `valid_to` filter needed since rows are contiguous/non-overlapping
by construction.

```sql
CREATE TABLE position_history (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID         NOT NULL REFERENCES employees(id),

  -- Effective dating (open-ended if valid_to IS NULL)
  valid_from        DATE         NOT NULL,
  valid_to          DATE,

  -- Position snapshot at this effective date
  plant_id          UUID         NOT NULL REFERENCES plants(id),
  department_id     UUID         NOT NULL REFERENCES departments(id),
  line_id           UUID         REFERENCES production_lines(id),
  shift_id          UUID         REFERENCES tbl_shift(id),
  grade_id          UUID         REFERENCES tbl_grade(id),
  position_id       UUID         REFERENCES tbl_position(id),
  reports_to_id     UUID         REFERENCES employees(id),
  basic_wage_monthly DECIMAL(12,2),  -- full monthly basic wage effective for this row's valid_from–valid_to span
  overtime_basic_wage_monthly DECIMAL(12,2),  -- nullable OT-specific override effective for this row's span; see employees.overtime_basic_wage_monthly note (3.1)
  change_reason     VARCHAR(120) NOT NULL, -- PROMOTION / TRANSFER / RESTRUCTURE / PROBATION_CONFIRMED / WAGE_ADJUSTMENT

  -- Audit
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_by        UUID         NOT NULL REFERENCES users(id),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_poshistory_employee  ON position_history(employee_id, valid_from DESC);
CREATE INDEX idx_poshistory_effective ON position_history(valid_from, valid_to);
```

### 3.4 Pay Components & Settings: `tbl_payment_setting` / `tbl_company_payment_setting` / `tbl_employee_payment_setting`

Replaces the old fixed-column `compensation_history` with a configurable catalog of pay
components (Cambodia factory context — earnings and deductions both live here, distinguished by
`category`) plus a tenant-wide default membership/value per line, plus a per-employee,
effective-dated assignment of which lines apply and at what base value. `pay_frequency`/`currency`
moved to `employees` (Section 3.1) since they're employee-level, not per pay-line.

The formula is shared tenant-wide per `code` — employees don't get their own formula, only their
own `value` (and whether the line applies to them at all: no row = they don't get it, e.g. an
employee with no `TRANSPORTATION_ALLOWANCE` row simply isn't paid that line). `category = TOTAL` is
for aggregate lines computed *from* other lines in the same run rather than earned/deducted on
their own (`TOTAL_BASIC_WAGE`, `GROSS_PAY`, `NET_PAY`) — because they're neither `BENEFIT` nor
`LOSS`, they're excluded by construction from any `SUM(... WHERE category = 'BENEFIT'/'LOSS')`
rollup, so they never get double-counted alongside the individual lines they total.
`is_required = true` marks a small set of system-defined lines (`GROSS_PAY`/`NET_PAY` and any
statutory line a jurisdiction can't run payroll without, e.g. `SALARY_TAX`) that a tenant can
retune but not remove — enforced at the API layer, not a DB constraint; `formula`/`value` stay
fully editable regardless. `formula_test_cases` gates every formula edit: the API sandbox-executes
each `{ context, base_value, expected_amount }` case against the proposed `formula` before the
write is accepted, and any mismatch rejects the save outright — `formula`/`formula_version` never
change on a failing test run. `formula_approved_by` must differ from the write's `updated_by`, same
self-approval-prohibited pattern as `tbl_employee_payment_setting.approved_by` below. Execution is a
real V8 isolate (`isolated-vm` or equivalent) — never Node's built-in `vm` module or `vm2` — with a
per-invocation wall-clock timeout and memory cap, and no non-deterministic globals exposed
(`Date.now`, `Math.random`, no network/filesystem), so a formula returns the same output for the
same input every time and a historical payslip stays reproducible on recalculation.

```sql
CREATE TABLE tbl_payment_setting (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  code              VARCHAR(40)   NOT NULL,  -- BASIC_WAGE, OVERTIME_WAGE, SUNDAY_WAGE, HOLIDAY_WAGE,
                                              -- OT_MEAL_ALLOWANCE, MEAL_ALLOWANCE, TRANSPORTATION_ALLOWANCE,
                                              -- ATTENDANCE_ALLOWANCE, SENIORITY_BONUS, POSITION_BONUS,
                                              -- SKILL_BONUS, PERFORMANCE_BONUS (category BENEFIT); SALARY_TAX,
                                              -- REFUND_PLAN, PREPAID, DEDUCTION, UNION_CONTRIBUTION (category LOSS);
                                              -- TOTAL_BASIC_WAGE, GROSS_PAY, NET_PAY (category TOTAL)
  name              VARCHAR(80)   NOT NULL,
  category          VARCHAR(10)   NOT NULL CHECK (category IN ('BENEFIT','LOSS','TOTAL')),
  calc_type         VARCHAR(20)   NOT NULL CHECK (calc_type IN ('FIXED_AMOUNT','FORMULA')),
  is_required       BOOLEAN       NOT NULL DEFAULT FALSE,  -- true blocks delete/deactivate at the API layer; see note above
  formula           TEXT,                    -- JavaScript, used when calc_type = FORMULA. Signature:
                                              -- (context, baseValue) => amount. MUST run sandboxed in a
                                              -- real V8 isolate (no fs/network access) — see note above.
  formula_version   SMALLINT      NOT NULL DEFAULT 1,  -- bumped only on a write that passes the
                                                        -- formula_test_cases gate below — past pay runs
                                                        -- record the version they used so an edit never
                                                        -- silently recomputes historical pay
  formula_test_cases JSONB,                  -- required non-empty when calc_type = FORMULA:
                                              -- [{ context, base_value, expected_amount }, ...]; see note above
  formula_approved_by UUID          REFERENCES users(id),  -- must differ from updated_by — see note above
  formula_approved_at TIMESTAMPTZ,
  display_order     SMALLINT,
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by        UUID          REFERENCES users(id),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_payment_setting_code ON tbl_payment_setting(tenant_id, code);

-- Tenant-wide default membership + base value for tbl_payment_setting lines — the template an HR
-- Admin's create/customize-employee-payment-setting screen copies from into that employee's own
-- tbl_employee_payment_setting rows. Effective-dated the same way as tbl_employee_payment_setting:
-- adding, dropping, or re-pricing a default line closes the current row (valid_to) and opens a new
-- one. This is a one-time copy, not a live default — the copy happens once, at the moment an
-- employee's payment setting is created (or an HR Admin explicitly re-syncs it); a later change here
-- does not retroactively touch any existing employee.
CREATE TABLE tbl_company_payment_setting (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id),
  payment_setting_id UUID         NOT NULL REFERENCES tbl_payment_setting(id),
  default_value     NUMERIC(12,2),  -- seeds tbl_employee_payment_setting.value on copy
  valid_from        DATE          NOT NULL,
  valid_to          DATE,           -- NULL = current default membership
  change_reason     VARCHAR(120),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by        UUID          NOT NULL REFERENCES users(id)
);

CREATE UNIQUE INDEX idx_company_payment_setting_current
  ON tbl_company_payment_setting(tenant_id, payment_setting_id) WHERE valid_to IS NULL;
CREATE INDEX idx_company_payment_setting_tenant
  ON tbl_company_payment_setting(tenant_id, valid_from DESC);

CREATE TABLE tbl_employee_payment_setting (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id           UUID          NOT NULL REFERENCES employees(id),
  payment_setting_id    UUID          NOT NULL REFERENCES tbl_payment_setting(id),
  value                 NUMERIC(12,2),  -- base amount/rate for this employee on this line;
                                         -- input to the formula when calc_type = FORMULA
  valid_from            DATE          NOT NULL,
  valid_to              DATE,           -- NULL = current
  change_reason         VARCHAR(120),
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by            UUID          NOT NULL REFERENCES users(id),
  approved_by           UUID          REFERENCES users(id),  -- must differ from created_by (Section 5.3)
  tenant_id             UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_emp_payment_setting_current
  ON tbl_employee_payment_setting(employee_id, payment_setting_id) WHERE valid_to IS NULL;
CREATE INDEX idx_emp_payment_setting_employee
  ON tbl_employee_payment_setting(employee_id, valid_from DESC);
```

> **Note:** there is no single `total_ctc` column anymore. Total compensation for a given date is
> `SUM(value)` across that employee's active `BENEFIT`-category rows — compute it at query/application
> time, not as a stored generated column.

### 3.5 Bank Accounts: `employee_bank_accounts`

```sql
CREATE TABLE employee_bank_accounts (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  account_holder    VARCHAR(120)  NOT NULL,
  bank_name         VARCHAR(80)   NOT NULL,
  account_no        TEXT          NOT NULL,  -- encrypted at rest
  ifsc_code         VARCHAR(12),
  swift_code        VARCHAR(12),
  account_type      VARCHAR(20)   NOT NULL DEFAULT 'SAVINGS',
  split_pct         NUMERIC(5,2)  NOT NULL DEFAULT 100.00,  -- must sum to 100 across all accounts
  is_primary        BOOLEAN       NOT NULL DEFAULT TRUE,
  is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
  verified_at       TIMESTAMPTZ,
  verified_by       UUID          REFERENCES users(id),
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);
```

### 3.6 Document Vault: `employee_documents`

```sql
CREATE TABLE employee_documents (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  doc_type          VARCHAR(40)   NOT NULL,
  -- e.g. ID_PROOF / ADDRESS_PROOF / EDUCATION / MEDICAL_FIT / BANK_PROOF / RELIEVING_LETTER / PHOTO / DISCIPLINARY_SCAN
  doc_label         VARCHAR(80)   NOT NULL,
  file_url          TEXT          NOT NULL,   -- encrypted blob reference
  file_hash         VARCHAR(64),              -- SHA-256 for integrity check
  mime_type         VARCHAR(60),
  expiry_date       DATE,                     -- null if no expiry
  is_verified       BOOLEAN       NOT NULL DEFAULT FALSE,
  verified_by       UUID          REFERENCES users(id),
  verified_at       TIMESTAMPTZ,
  uploaded_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  uploaded_by       UUID          NOT NULL REFERENCES users(id),
  is_current        BOOLEAN       NOT NULL DEFAULT TRUE,  -- false when superseded
  disciplinary_record_id UUID     REFERENCES employee_disciplinary_records(id),  -- set when doc_type = DISCIPLINARY_SCAN
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_docs_employee  ON employee_documents(employee_id, doc_type);
CREATE INDEX idx_docs_expiry    ON employee_documents(expiry_date) WHERE expiry_date IS NOT NULL AND is_current = TRUE;
CREATE INDEX idx_docs_discipline ON employee_documents(disciplinary_record_id) WHERE disciplinary_record_id IS NOT NULL;
```

### 3.7 Disciplinary Records: `employee_disciplinary_records`

```sql
CREATE TABLE employee_disciplinary_records (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),

  record_type       VARCHAR(20)   NOT NULL CHECK (record_type IN
                    ('VERBAL_WARNING','WRITTEN_WARNING','SHOW_CAUSE_NOTICE','SUSPENSION','TERMINATION_NOTICE')),
  severity          VARCHAR(10)   NOT NULL DEFAULT 'LOW' CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  reference_no      VARCHAR(40)   NOT NULL,   -- e.g. SP/2026/ASM3/0044

  incident_date     DATE          NOT NULL,
  violation_summary VARCHAR(200)  NOT NULL,
  description       TEXT,

  issued_by         UUID          NOT NULL REFERENCES users(id),
  issued_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
  acknowledged_by_employee BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at   TIMESTAMPTZ,

  status            VARCHAR(20)   NOT NULL DEFAULT 'OPEN' CHECK (status IN
                    ('OPEN','UNDER_INVESTIGATION','CLOSED','APPEALED','RESCINDED')),
  resolution_notes  TEXT,
  resolved_by       UUID          REFERENCES users(id),
  resolved_at       TIMESTAMPTZ,

  expiry_date       DATE,         -- date after which this record no longer counts toward escalation
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_discipline_refno   ON employee_disciplinary_records(tenant_id, reference_no);
CREATE INDEX idx_discipline_employee ON employee_disciplinary_records(employee_id, incident_date DESC);
CREATE INDEX idx_discipline_status   ON employee_disciplinary_records(status) WHERE status IN ('OPEN','UNDER_INVESTIGATION');
```

Scanned hard copies (the signed warning letter / show-cause notice / suspension order) are stored as rows in `employee_documents` with `doc_type = 'DISCIPLINARY_SCAN'` and `disciplinary_record_id` pointing back here — this reuses the existing upload/verify/hash pipeline instead of duplicating file-storage columns, and supports multiple scanned pages per record.

### 3.8 Audit Trail: `employee_audit_log`

```sql
CREATE TABLE employee_audit_log (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  action            VARCHAR(40)   NOT NULL,
  -- CREATE / UPDATE / TERMINATE / ARCHIVE / RESTORE / BIOMETRIC_ENROLL / DOC_UPLOAD /
  -- DISCIPLINARY_RECORD_CREATE / DISCIPLINARY_RECORD_UPDATE / DISCIPLINARY_SCAN_UPLOAD / EMP_CODE_REGENERATE
  field_name        VARCHAR(80),              -- null for whole-record actions
  old_value         TEXT,                     -- encrypted if PII field
  new_value         TEXT,                     -- encrypted if PII field
  changed_by        UUID          NOT NULL REFERENCES users(id),
  changed_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
  change_reason     TEXT,
  ip_address        INET,
  user_agent        TEXT,
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_audit_employee ON employee_audit_log(employee_id, changed_at DESC);
CREATE INDEX idx_audit_actor    ON employee_audit_log(changed_by, changed_at DESC);
```

### 3.9 Termination: `tbl_termination`

One-to-one with `employees`, replacing the old `employees.termination_date` / `employees.termination_reason` columns (Section 3.1).

```sql
CREATE TABLE tbl_termination (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id         UUID          NOT NULL UNIQUE REFERENCES employees(id),
  notice_date         DATE,
  termination_date    DATE          NOT NULL,
  termination_type    VARCHAR(20)   NOT NULL CHECK (termination_type IN ('RESIGNED','TERMINATED','ABANDONMENT')),
  termination_reason  TEXT          NOT NULL,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by          UUID          NOT NULL REFERENCES users(id),
  tenant_id           UUID          NOT NULL REFERENCES tenants(id)
);

CREATE UNIQUE INDEX idx_termination_employee ON tbl_termination(employee_id);
CREATE INDEX idx_termination_tenant          ON tbl_termination(tenant_id);
```

### 3.10 Attendance Shift Policy: `tbl_shift`

The attendance policy an employee is assigned to (e.g. `MS` = morning shift policy, `NS` = night shift
policy), used to calculate monthly attendance compliance — late arrivals, early leaves, working-day
quota. Each `tbl_shift` policy is made up of one or more MOD-02 `shift_types` *segments* (e.g. `MS` is
built from `MS-1` 07:00–11:00 + `MS-2` 12:00–16:00; `NS` from `NS-1` 20:00–24:00 + `NS-2` 01:00–05:00) —
`shift_types.shift_id` FKs back to this table. See [03-roster-shift.md](../db-blueprint/03-roster-shift.md)
`SHIFT_TYPES` for the segment-level detail (day-of-week overrides, per-segment OT/night-differential
thresholds).

`total_limited_come_late_and_leave_early_per_month` is meant to drive MOD-03's late-accumulation
auto-absence rule (§5.4 there), which currently hardcodes the threshold at 3 lates/month instead of
reading it from the employee's `tbl_shift` policy — worth reconciling when MOD-03 is next revisited.

```sql
CREATE TABLE tbl_shift (
  id                                                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name                                                VARCHAR(60)   NOT NULL,  -- e.g. "MS", "NS"
  working_day_per_month                               SMALLINT      NOT NULL,
  working_hour_per_day                                DECIMAL(4,2)  NOT NULL,
  total_limited_come_late_and_leave_early_per_month   SMALLINT      NOT NULL DEFAULT 0,
  weekend_holiday_alternate_shift_id                  UUID          REFERENCES tbl_shift(id),  -- policy MOD-02 auto-roster switches an employee to on weekends/holidays instead of this one; null = no auto-jump
  off_day                                             SMALLINT      NOT NULL DEFAULT 0,  -- weekly rest day, 0=Sunday..6=Saturday; default Sunday
  is_active                                           BOOLEAN       NOT NULL DEFAULT TRUE,
  tenant_id                                           UUID          NOT NULL REFERENCES tenants(id),
  created_at                                          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CHECK (off_day BETWEEN 0 AND 6)
);

CREATE INDEX idx_shift_tenant ON tbl_shift(tenant_id);
```

### 3.11 Unions: `tbl_union` / `tbl_employee_union`

Master list of unions a tenant's employees may belong to, plus the membership link. An employee can
belong to multiple unions simultaneously (e.g. Cambodia) — many-to-many between `employees` and
`tbl_union`. Replaces the old `employees.union_member` / `employees.union_local_no` columns
(Section 3.1).

```sql
CREATE TABLE tbl_union (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(80)   NOT NULL,
  other_name        VARCHAR(80),    -- alias / alternate name
  local_no          VARCHAR(20),
  contribute_fee    DECIMAL(10,2),  -- membership fee
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE TABLE tbl_employee_union (
  id               UUID     PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      UUID     NOT NULL REFERENCES employees(id),
  union_id         UUID     NOT NULL REFERENCES tbl_union(id),
  date_of_joined   DATE,
  dis_active       BOOLEAN  NOT NULL DEFAULT TRUE,  -- true = active membership
  tenant_id        UUID     NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_emp_union_employee ON tbl_employee_union(employee_id);
CREATE INDEX idx_emp_union_union    ON tbl_employee_union(union_id);
```

### 3.12 Family / Dependents: `tbl_employee_family`

```sql
CREATE TABLE tbl_employee_family (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id     UUID          NOT NULL REFERENCES employees(id),
  family_type     VARCHAR(20)   NOT NULL CHECK (family_type IN ('FATHER','MOTHER','SPOUSE','CHILD')),
  name            VARCHAR(120)  NOT NULL,
  other_name      VARCHAR(120),                 -- alias / maiden name
  date_of_birth   DATE,
  telephone       VARCHAR(20),                  -- encrypted
  job             VARCHAR(80),                  -- occupation
  tenant_id       UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_emp_family_employee ON tbl_employee_family(employee_id);
```

### 3.13 Prior Work Experience: `tbl_employee_job_history`

Resume/CV data — jobs the employee held before joining this company. Distinct from
`position_history` (Section 3.3), which tracks positions held *within* this company.

```sql
CREATE TABLE tbl_position (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(80)   NOT NULL,
  tenant_id   UUID          NOT NULL REFERENCES tenants(id)
);

CREATE TABLE tbl_skill (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(80)   NOT NULL,
  tenant_id   UUID          NOT NULL REFERENCES tenants(id)
);

CREATE TABLE tbl_employee_job_history (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       UUID          NOT NULL REFERENCES employees(id),
  company_name      VARCHAR(120)  NOT NULL,
  employment_year   VARCHAR(20),                 -- e.g. "2018-2020"
  position_id       UUID          REFERENCES tbl_position(id),
  skill_id          UUID          REFERENCES tbl_skill(id),
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_job_history_employee ON tbl_employee_job_history(employee_id);
```

### 3.14 Grade: `tbl_grade`

Master list of grades — replaces the old free-text `employees.grade` / `position_history.grade`
columns (`L1`–`L5`) with a proper FK.

```sql
CREATE TABLE tbl_grade (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(20)   NOT NULL,  -- e.g. "L3"
  other_name    VARCHAR(80),             -- e.g. "Senior Technician"
  point         SMALLINT,                -- ranking/weight, used to compare grades (promotion/demotion)
  tenant_id     UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_grade_tenant ON tbl_grade(tenant_id);
```

### 3.15 Contract History: `tbl_employee_contract`

Per-employee contract history — each row is one contract instance, of the type defined by
`tbl_employment_contract` (referenced throughout this doc via `employees.employment_contract_id`
but not yet defined as its own table). Supports renewals over time (one employee can have multiple
rows here).

```sql
CREATE TABLE tbl_employee_contract (
  id                        UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id               UUID          NOT NULL REFERENCES employees(id),
  employment_contract_id    UUID          REFERENCES tbl_employment_contract(id),
  contract_from             DATE,
  contract_to               DATE,
  duration                  SMALLINT,                -- months
  status                    VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','EXPIRED','RENEWED','TERMINATED')),
  basic_salary              DECIMAL(12,2),
  created_at                TIMESTAMPTZ   NOT NULL DEFAULT now(),
  created_by                UUID          NOT NULL REFERENCES users(id),
  updated_at                TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by                UUID          NOT NULL REFERENCES users(id),
  tenant_id                 UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_emp_contract_employee ON tbl_employee_contract(employee_id, contract_from DESC);
```

### 3.16 Tenant Policy Configuration: `profile_setting`

One row per tenant — same one-row-per-tenant pattern as `employee_code_config` (Section 3.2),
collecting the remaining tenant-wide policy restrictions/defaults that don't belong to any single
table above: minimum hiring age, national ID / NSSF ID format validation, a monthly basic-wage
ceiling, and the contract end-date rounding rule. `emp_code` generation itself stays in
`employee_code_config` rather than being duplicated here.

`nssf_id_length_restriction` assumes an `nssf_id` column on `employees` (Cambodia's National Social
Security Fund member ID) that isn't actually modeled there yet — only `national_id` exists today
(Section 3.1). Adding it would follow the same encrypted-at-rest + `_hash` duplicate-detection
pattern as `national_id` / `national_id_hash`. `max_basic_wage_monthly` is a ceiling enforced at the
API layer (not a DB CHECK) against `employees.basic_wage_monthly` / `position_history.basic_wage_monthly`
(Section 3.1, 3.3) on write — a wage adjustment that would exceed it is rejected rather than
silently clamped.

`contract_end_pattern` controls how `tbl_employee_contract.contract_to` (Section 3.15) is derived
from `contract_from` + `duration` (months) when a contract is created:
- **`NORMAL`** — exact calendar arithmetic, no month-end rounding: `contract_to = (contract_from +
  duration months) − 1 day`.
- **`ROUND_DOWN_MONTH_END`** — always rounds down so the actual span never exceeds `duration`
  months: `contract_to = LAST_DAY_OF_MONTH(contract_from's month + duration − 1)`.
- **`DAY_THRESHOLD_SPLIT`** — hybrid, keyed off `contract_end_day_threshold`: if
  `DAY(contract_from) <= contract_end_day_threshold`, behaves like `ROUND_DOWN_MONTH_END`;
  otherwise rounds up instead — `contract_to = LAST_DAY_OF_MONTH(contract_from's month + duration)`.

`contract_end_day_threshold` is only consulted under `DAY_THRESHOLD_SPLIT`; a no-op under the other
two patterns. `auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly`,
when true, auto-promotes an employee's wage to the new `employment_contract_id`'s default whenever
that FK changes (e.g. a probation contract converting to permanent) — closes the current
`position_history` row and opens a new one, the same effective-dating any other wage change already
goes through. Default false. This presumes a `default_basic_wage_monthly` column on
`tbl_employment_contract`, which — like the rest of that table — is referenced but not yet defined
here (see Section 3.15 note).

```sql
CREATE TABLE profile_setting (
  tenant_id             UUID          PRIMARY KEY REFERENCES tenants(id),  -- one config row per tenant
  age_restriction       SMALLINT      NOT NULL DEFAULT 18,    -- minimum hiring age; enforced at the API layer against employees.date_of_birth vs join_date
  national_id_length_restriction SMALLINT NOT NULL DEFAULT 8,  -- expected length of employees.national_id before encryption
  nssf_id_length_restriction SMALLINT  NOT NULL DEFAULT 14,   -- expected length of an nssf_id on employees; that column does not exist yet — see note above
  max_basic_wage_monthly DECIMAL(12,2) NOT NULL DEFAULT 3000, -- ceiling on employees.basic_wage_monthly / position_history.basic_wage_monthly; see note above
  contract_end_pattern  VARCHAR(20)   NOT NULL DEFAULT 'NORMAL' CHECK (contract_end_pattern IN ('NORMAL','ROUND_DOWN_MONTH_END','DAY_THRESHOLD_SPLIT')),
  contract_end_day_threshold SMALLINT NOT NULL DEFAULT 15,    -- day-of-month cutoff, only consulted when contract_end_pattern = DAY_THRESHOLD_SPLIT
  auto_promote_basic_wage_monthly_follow_employment_contract_default_basic_wage_monthly BOOLEAN NOT NULL DEFAULT FALSE,  -- see note above
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_by            UUID          REFERENCES users(id)
);
```

### 3.17 Leave Types: `tbl_leave_type`

Master list of leave types — replaces the old free-text/ENUM `leave_type` columns on
`LEAVE_REQUESTS`/`ESS_LEAVE_REQUESTS`/`LEAVE_BALANCES` (MOD-03 T&A / MOD-07 ESS, outside this
module).

```sql
CREATE TABLE tbl_leave_type (
  id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(80)   NOT NULL,   -- e.g. "Annual Leave"
  other_name        VARCHAR(80),              -- alias / alternate name
  abbreviation      VARCHAR(10),              -- e.g. "AL", "SL"
  payment_by_percentage DECIMAL(5,2),         -- % of regular pay during this leave type, e.g. 100 (full pay), 50 (half pay)
  deduct_from_annual_leave_entitle BOOLEAN NOT NULL DEFAULT FALSE,  -- true if taking this leave type deducts from the employee's annual leave entitlement
  tenant_id         UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_leave_type_tenant ON tbl_leave_type(tenant_id);
```

### 3.18 Work Accommodations: `employee_work_accommodations`

Time-bound protected-status accommodations that MOD-03 T&A attendance calc must honor when
computing early-departure minutes. Only one `ACTIVE` row per `(employee_id, accommodation_type)` at
a time. `POST_MATERNITY` rows are normally created automatically off the employee's `MATERNITY`
leave request return date (MOD-03), with `effective_to` = return date + the statutory window; a
supervisor can still create one manually. Rows past `effective_to` are swept to `EXPIRED` by a daily
job rather than deleted, preserving the accommodation history.

```sql
CREATE TABLE employee_work_accommodations (
  id                    UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id           UUID          NOT NULL REFERENCES employees(id),
  accommodation_type    VARCHAR(20)   NOT NULL CHECK (accommodation_type IN ('PREGNANCY','DISABILITY','POST_MATERNITY')),
  early_leave_minutes   SMALLINT      NOT NULL,  -- minutes an early clock-out is excused before it counts as EARLY_DEPART; default by type — 15 for PREGNANCY/DISABILITY, 30 for POST_MATERNITY — stored per row so it can be overridden
  effective_from        DATE          NOT NULL,
  effective_to          DATE,          -- nullable: NULL for DISABILITY (ongoing unless revoked); required for PREGNANCY and POST_MATERNITY
  supporting_doc_id     UUID          REFERENCES employee_documents(id),  -- medical certificate backing the accommodation
  status                VARCHAR(20)   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','EXPIRED','REVOKED')),
  approved_by           UUID          REFERENCES users(id),  -- HR sign-off
  approved_at           TIMESTAMPTZ,
  notes                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  tenant_id             UUID          NOT NULL REFERENCES tenants(id)
);

CREATE INDEX idx_accommodation_employee_status ON employee_work_accommodations(employee_id, status);
CREATE UNIQUE INDEX idx_accommodation_active ON employee_work_accommodations(employee_id, accommodation_type) WHERE status = 'ACTIVE';
```

---

## 4. API CONTRACT

### 4.1 Base URL
```
/api/v1/workforce
```

### 4.2 Endpoints

#### Employee Registry

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/employees` | Paginated, filterable, sortable employee list | HR_ADMIN, HR_OFFICER, PAYROLL_MGR (restricted fields) |
| `POST` | `/employees` | Create new employee record | HR_ADMIN, HR_OFFICER |
| `GET` | `/employees/:id` | Full employee profile | HR_ADMIN (full), HR_OFFICER, SUPERVISOR (own team) |
| `PATCH` | `/employees/:id` | Partial update (field-level audit trail) | HR_ADMIN, HR_OFFICER |
| `POST` | `/employees/:id/terminate` | Terminate employee — sets status, records reason, date | HR_ADMIN |
| `POST` | `/employees/:id/reinstate` | Reinstate terminated employee | HR_ADMIN |
| `POST` | `/employees/bulk-import` | Upload CSV/Excel, returns import job ID | HR_ADMIN |
| `GET` | `/employees/bulk-import/:jobId` | Poll import job status and error report | HR_ADMIN |
| `GET` | `/employees/duplicates` | List unresolved duplicate detection queue | HR_ADMIN |
| `POST` | `/employees/duplicates/:id/resolve` | Mark duplicate as merged or dismissed | HR_ADMIN |

#### Employee Code Settings

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/settings/employee-code-config` | Get tenant's active code scheme + prefix/digit settings | HR_ADMIN, SYSTEM_ADMIN |
| `PUT` | `/settings/employee-code-config` | Change scheme (does not retroactively regenerate existing codes) | SYSTEM_ADMIN |
| `GET` | `/employees/:id/code-history` | All emp_codes ever held by this employee, with valid_from/valid_to | HR_ADMIN |

#### Position & Compensation

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/employees/:id/positions` | Full position history (effective-dated) | HR_ADMIN |
| `POST` | `/employees/:id/positions` | Record position change with valid_from date | HR_ADMIN |
| `GET` | `/employees/:id/contracts` | Full contract history | HR_ADMIN |
| `POST` | `/employees/:id/contracts` | Record new contract (initial or renewal) | HR_ADMIN |
| `GET` | `/employees/:id/payment-settings` | Full payment-line assignment history | HR_ADMIN, PAYROLL_MGR |
| `POST` | `/employees/:id/payment-settings` | Assign/change a payment line (approval required) | HR_ADMIN (approval required) |
| `PATCH` | `/employees/:id/payment-settings/:settingId` | End a payment line (sets valid_to) | HR_ADMIN |
| `GET` | `/payment-settings` | List tenant's payment-line catalog (for dropdowns) | HR_ADMIN, PAYROLL_MGR |
| `POST` | `/payment-settings` | Create a payment-line type (code, category, formula) | SYSTEM_ADMIN |
| `PATCH` | `/payment-settings/:id` | Edit a payment-line type (bumps formula_version) | SYSTEM_ADMIN |
| `GET` | `/employees/:id/bank-accounts` | List bank accounts | HR_ADMIN, PAYROLL_MGR |
| `POST` | `/employees/:id/bank-accounts` | Add bank account | HR_ADMIN |
| `PATCH` | `/employees/:id/bank-accounts/:accId` | Update / deactivate bank account | HR_ADMIN |
| `GET` | `/employees/:id/unions` | List union memberships | HR_ADMIN, HR_OFFICER |
| `POST` | `/employees/:id/unions` | Add union membership | HR_ADMIN, HR_OFFICER |
| `PATCH` | `/employees/:id/unions/:membershipId` | Update / deactivate union membership | HR_ADMIN |
| `GET` | `/unions` | List tenant's unions (master list, for dropdowns) | HR_ADMIN, HR_OFFICER |
| `GET` | `/employees/:id/family` | List family members / dependents | HR_ADMIN, HR_OFFICER |
| `POST` | `/employees/:id/family` | Add family member | HR_ADMIN, HR_OFFICER |
| `PATCH` | `/employees/:id/family/:familyId` | Update family member | HR_ADMIN, HR_OFFICER |
| `DELETE` | `/employees/:id/family/:familyId` | Remove family member | HR_ADMIN |
| `GET` | `/employees/:id/job-history` | List prior work experience | HR_ADMIN, HR_OFFICER |
| `POST` | `/employees/:id/job-history` | Add prior work experience entry | HR_ADMIN, HR_OFFICER |
| `PATCH` | `/employees/:id/job-history/:jobHistoryId` | Update prior work experience entry | HR_ADMIN, HR_OFFICER |
| `DELETE` | `/employees/:id/job-history/:jobHistoryId` | Remove prior work experience entry | HR_ADMIN |
| `GET` | `/positions` | List tenant's job title master list (for dropdowns) | HR_ADMIN, HR_OFFICER |
| `GET` | `/skills` | List tenant's skill master list (for dropdowns) | HR_ADMIN, HR_OFFICER |
| `GET` | `/grades` | List tenant's grade master list (for dropdowns) | HR_ADMIN, HR_OFFICER |

#### Documents

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/employees/:id/documents` | List all documents with status | HR_ADMIN, HR_OFFICER |
| `POST` | `/employees/:id/documents` | Upload document (multipart) | HR_ADMIN, HR_OFFICER |
| `PATCH` | `/employees/:id/documents/:docId/verify` | Mark document as verified | HR_ADMIN |
| `GET` | `/employees/:id/documents/:docId/download` | Signed download URL (30s expiry) | HR_ADMIN, HR_OFFICER |

#### Disciplinary Records

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/employees/:id/disciplinary-records` | List disciplinary records for employee | HR_ADMIN, HR_OFFICER; SUPERVISOR (own team, summary fields only) |
| `POST` | `/employees/:id/disciplinary-records` | Create disciplinary record | HR_ADMIN, HR_OFFICER |
| `GET` | `/employees/:id/disciplinary-records/:recordId` | Full record detail incl. scan list | HR_ADMIN, HR_OFFICER |
| `PATCH` | `/employees/:id/disciplinary-records/:recordId` | Update status / acknowledgement / resolution | HR_ADMIN |
| `POST` | `/employees/:id/disciplinary-records/:recordId/scan` | Upload scanned hard copy (multipart; stored in Document Vault) | HR_ADMIN, HR_OFFICER |
| `GET` | `/employees/:id/disciplinary-records/:recordId/scan/:docId/download` | Signed download URL for a scan (30s expiry) | HR_ADMIN |

#### Org Structure

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/org/departments` | Department tree | HR_ADMIN, PLANT_MGR |
| `GET` | `/org/plants` | Plant list with headcount | HR_ADMIN, PLANT_MGR |
| `GET` | `/org/cost-centers` | Cost center list | HR_ADMIN, PAYROLL_MGR |
| `GET` | `/org/headcount` | Authorized vs. actual headcount by dept/plant | HR_ADMIN, PLANT_MGR |

#### Audit

| Method | Path | Description | Auth Role |
|---|---|---|---|
| `GET` | `/employees/:id/audit-log` | Full audit trail for an employee record | HR_ADMIN, SYSTEM_ADMIN |
| `GET` | `/audit-log` | Global audit log (filterable by actor, date, action) | SYSTEM_ADMIN |

### 4.3 Query Parameters for `GET /employees`

```
page            integer   default 1
page_size       integer   default 50, max 200
sort            string    e.g. "full_name:asc" or "join_date:desc"
search          string    searches full_name, emp_code, badge_no
plant_id        uuid      filter by plant
department_id   uuid      filter by department
employee_type   string    PERMANENT | CONTRACT | TEMP | …
employee_status string    ACTIVE | PROBATION | SUSPENDED | TERMINATED
shift_id        uuid      filter by tbl_shift
grade_id        uuid      filter by tbl_grade
union_id        uuid      filter by tbl_union membership (has an active tbl_employee_union row)
fields          string    comma-separated field projection (e.g. "id,full_name,grade_id")
```

### 4.4 Response Shape: `GET /employees`

```json
{
  "data": [
    {
      "id": "uuid",
      "emp_code": "EMP-00412",
      "badge_no": "14412",
      "full_name": "Ramesh Thorat",
      "department": { "id": "uuid", "name": "Assembly Line 3", "code": "ASM3" },
      "plant": { "id": "uuid", "name": "Pune Unit-2", "code": "PU2" },
      "line": { "id": "uuid", "name": "Bay-D" },
      "shift": { "id": "uuid", "name": "Sup-Shift" },
      "grade": { "id": "uuid", "name": "L3" },
      "employee_type": "PERMANENT",
      "employee_status": "ACTIVE",
      "join_date": "2021-03-15",
      "biometric_enrolled": true,
      "photo_url": "https://cdn.example.com/photos/EMP-00412.jpg",
      "mobile_primary": "+91-98XXXXXXXX",
      "created_at": "2021-03-14T10:22:00Z",
      "updated_at": "2026-07-01T08:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "page_size": 50,
    "total": 1247,
    "total_pages": 25
  }
}
```

---

## 5. BUSINESS RULES

### 5.1 Employee Code Generation
- Always generated server-side on record creation — never supplied by client
- Each tenant selects exactly one scheme in `employee_code_config.scheme` (Section 3.2); `number_digit_length` (default 5) and `separator` (default `-`) are also tenant-configurable
- **`NUMBER_ONLY`** — plain zero-padded number, no prefix. E.g. `00042`. Backed by the tenant-wide counter (`employee_code_counters` row with `line_id IS NULL`).
- **`PREFIX_GLOBAL_NUMBER`** — `employee_code_config.static_prefix` (default `EMP`) + separator + number from the same tenant-wide counter as `NUMBER_ONLY`. E.g. `EMP-00042`.
- **`PREFIX_LINE_SCOPED_NUMBER`** — `<line short code>` + separator + number, where the number comes from a counter scoped to that `line_id` (each line counts independently, starting at 1). E.g. `BAY-D-00003`.
- **`PREFIX_LINE_GLOBAL_NUMBER`** — prefix is the employee's current line (same as `PREFIX_LINE_SCOPED_NUMBER`), but the number comes from the tenant-wide counter (same sequence as `NUMBER_ONLY`), so the numeric identity persists across the employee's career even though the line-derived prefix changes.
- **Regeneration on line transfer:** for `PREFIX_LINE_SCOPED_NUMBER`, every change to `line_id` (via `position_history`, Section 5.3) draws a new number from the destination line's counter and regenerates the full code. For `PREFIX_LINE_GLOBAL_NUMBER`, a line transfer re-renders the prefix against the new line but keeps `emp_code_seq_no` unchanged. `NUMBER_ONLY` and `PREFIX_GLOBAL_NUMBER` never regenerate — once assigned, the code is permanent and never reused, even after termination.
- Every regeneration closes the current `employee_code_history` row (`valid_to = now()`) and opens a new one (`change_reason = 'LINE_TRANSFER_REGEN'`); the very first assignment is logged as `INITIAL_ASSIGN`. This also writes `employee_audit_log.action = EMP_CODE_REGENERATE` and publishes `EMPLOYEE_CODE_CHANGED` (Section 7).
- **Architectural rule:** because `emp_code` can change under line-scoped schemes, no other module, integration event, or FK may key off it — always reference `employees.id` (UUID). `emp_code` is a display/business identifier only, looked up via `employee_code_history` when an old value surfaces (e.g. a printed badge or an old payslip).

### 5.2 Duplicate Detection
- On create or bulk import: hash the National ID (SHA-256) and query `national_id_hash`
- Also check `mobile_primary` for soft duplicates
- Exact National ID match → hard block, must resolve before save
- Mobile match only → soft warning, HR must acknowledge and proceed

### 5.3 Effective Dating Rules
- Every position change creates a new `position_history` row with `valid_from = change_date`
- Previous row's `valid_to` is set to `change_date - 1 day` automatically
- A position change cannot be backdated more than 90 days without SYSTEM_ADMIN approval
- `tbl_employee_payment_setting` changes require `approved_by` to be set (a different user than `created_by`)
- Editing a `tbl_payment_setting` formula bumps `formula_version`; already-calculated pay runs keep referencing the version they used and never silently recompute

### 5.4 Termination Rules
- Setting `employee_status = TERMINATED` triggers:
  - A `tbl_termination` row must be created in the same transaction (Section 3.9), with:
    - `termination_date` — required
    - `termination_type` — required (`RESIGNED` / `TERMINATED` / `ABANDONMENT`)
    - `termination_reason` — required (min 20 characters)
  - System publishes `EMPLOYEE_TERMINATED` event (consumed by MOD-04 Payroll for final settlement)
  - System publishes `EMPLOYEE_TERMINATED` event (consumed by MOD-02 Roster to remove from future shifts)
  - Badge number is flagged as inactive in T&A (MOD-03) but NOT reassigned for 1 year
- Record becomes read-only. Reinstating requires HR_ADMIN + documented reason; the `tbl_termination` row is left in place as history (not deleted).

### 5.5 Bank Account Split Rules
- All active bank accounts for an employee must have `split_pct` values that sum to exactly 100.00
- Minimum 1 account marked `is_primary = TRUE`
- Bank account number stored encrypted (AES-256). Displayed masked: `XXXX XXXX 1234`
- Any change to bank account details triggers a 48-hour hold before payroll can use the new account (fraud prevention)

### 5.6 Document Checklist by Employee Type

| Document | PERMANENT | CONTRACT | TEMP | APPRENTICE |
|---|---|---|---|---|
| National ID Proof | Required | Required | Required | Required |
| Address Proof | Required | Required | Optional | Required |
| Educational Certificate | Required | Optional | No | Required |
| Medical Fitness Certificate | Required | Required | Required | Required |
| Bank Account Proof | Required | Required | No | Required |
| Previous Relieving Letter | Required | Optional | No | No |
| Agency Agreement | No | No | Required | No |

### 5.7 Disciplinary Record Rules
- `reference_no` is required and unique per tenant (format `<TYPE_CODE>/<YEAR>/<DEPT>/<SEQ>`, e.g. `SP/2026/ASM3/0044`); generated server-side, client may not overwrite
- Escalation path is informational, not enforced by the system: `VERBAL_WARNING → WRITTEN_WARNING → SHOW_CAUSE_NOTICE → SUSPENSION → TERMINATION_NOTICE`
- 3 or more `OPEN`/`UNDER_INVESTIGATION` records of type `WRITTEN_WARNING` or higher within a rolling 12-month window auto-flags the employee profile for HR_ADMIN escalation review
- `record_type = SUSPENSION` requires the operator to also set `employee_status = SUSPENDED` on the employee record (Section 3.1) via the same transaction
- `record_type = TERMINATION_NOTICE` does **not** terminate the employee by itself — it is a documented notice only; actual termination still goes through the flow in 5.4
- A scanned hard copy (`employee_documents` row with `doc_type = DISCIPLINARY_SCAN`) is required before a record of type `WRITTEN_WARNING` or higher can move to `status = CLOSED`; `VERBAL_WARNING` does not require a scan
- Every create/status-change writes to `employee_audit_log` (`DISCIPLINARY_RECORD_CREATE` / `DISCIPLINARY_RECORD_UPDATE`); every scan upload writes `DISCIPLINARY_SCAN_UPLOAD`
- Records are retained per the statutory schedule in Section 8, even if the employee is later terminated — the shell is preserved under legal hold rules identical to PII (Section 8)

### 5.8 PII Field Encryption
The following fields must be encrypted at rest (AES-256, key managed by KMS):
- `national_id`, `mobile_primary`, `mobile_secondary`, `emergency_contact_mobile`
- `address_line1`, `address_line2`, `account_no` (bank)
- `photo_url`, biometric templates (stored outside this module — in biometric service only)
- `employee_audit_log.old_value` / `new_value` for any of the above fields

---

## 6. SCREEN WIREFRAMES

### 6.1 Screen: All Employees — Master List

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ WORKFORCE · ALL EMPLOYEES · Pune Unit-2                         [+ Add Employee] [📤 Import]   │
│ Search: [🔍 Name, ID, Badge, Dept…___________]  [Plant ▾] [Dept ▾] [Type ▾] [Status ▾] [⚙ Col]│
│ 1,247 employees · 1,198 Active · 31 Probation · 12 Suspended · 6 Terminated  [📥 Export CSV]  │
├──────┬──────────┬──────────────────┬──────────┬──────┬──────┬──────┬─────────┬──────────┬──────┤
│  ☐   │ EMP CODE │ NAME             │ DEPT     │ LINE │ SHFT │ GRD  │ TYPE    │ STATUS   │ AUDIT│
├──────┼──────────┼──────────────────┼──────────┼──────┼──────┼──────┼─────────┼──────────┼──────┤
│  ☐   │EMP-00001 │ 🖼 Aakash Salunkhe│ Assembly │Bay-B │  A1  │  L4  │PERMANENT│ ● Active │CLEAN │
│  ☐   │EMP-00187 │ 🖼 Sunita Patil  │ Stamping │Bay-A │  A1  │  L2  │PERMANENT│ ● Active │⚠FLGD│
│  ☐   │EMP-00298 │ 🖼 Deepika Rao   │ QC Insp. │Bay-G │  A1  │  L3  │PERMANENT│ ● Active │🟡PEND│
│  ☐   │EMP-00377 │ 🖼 Priya Kamble  │ Stamping │Bay-A │  B2  │  L1  │PERMANENT│ ⏸ Suspend│⚠FLGD│
│  ☐   │EMP-00412 │ 🖼 Ramesh Thorat │ Assembly │Bay-D │  B2  │  L3  │PERMANENT│ ● Active │CLEAN │
│  ☐   │EMP-00488 │ 🖼 Lalita More   │ Paint Sh.│Bay-F │  A1  │  L2  │PERMANENT│ ● Active │CLEAN │
│  ☐   │EMP-00563 │ 🖼 Ganesh Mane   │ Welding  │Bay-E │  C3  │  L3  │PERMANENT│ ● Active │⚠FLGD│
│  ☐   │EMP-00619 │ 🖼 Meera Kulkarn │ Packaging│Bay-H │  C3  │  L1  │PERMANENT│ ● Active │CLEAN │
│  ☐   │EMP-00731 │ 🖼 Kavya Sharma  │ Paint Sh.│Bay-F │  B2  │  L2  │CONTRACT │ 🟡 Probn │CLEAN │
│  ☐   │EMP-00845 │ 🖼 Arjun Desai   │ Assembly │Bay-B │  A1  │  L2  │PERMANENT│ ● Active │CLEAN │
│  ☐   │EMP-00954 │ 🖼 Vivek Jadhav  │ Welding  │Bay-E │  A1  │  L3  │PERMANENT│ ● Active │🔒LCKD│
│  ☐   │EMP-01089 │ 🖼 Nitin Bhosale │ Welding  │Bay-E │  C3  │  L2  │PERMANENT│ ● Active │🟡PEND│
│  ☐   │EMP-01102 │ 🖼 Sanjay Wagh   │ Assembly │Bay-C │  B2  │  L2  │PERMANENT│ ● Active │CLEAN │
│  ☐   │EMP-00231 │ 🖼 Hemant Gaikwad│ Assembly │Bay-B │  –   │  L1  │PERMANENT│ ✗ Termin.│🔒LCKD│
├──────┴──────────┴──────────────────┴──────────┴──────┴──────┴──────┴─────────┴──────────┴──────┤
│ [☐ Select All]  [Bulk: Reassign Dept ▾] [Change Status ▾] [Export Selected]                   │
│ Page 1 of 25  [< 1 2 3 … 25 >]  Rows per page: [50 ▾]                                         │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Screen: Employee Profile — Tab 1 (PII)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ← Back to Registry     EMP-00412 · Ramesh Thorat · Assembly Line 3 · Sup-Shift · Grade L3      │
│ [● Active]  [🖊 Edit]  [🔄 Position Change]  [💰 Comp Change]  [✗ Terminate]  [🖨 Print Profile]│
├──────────────────────────────┬──────────────────────────────────────────────────────────────────┤
│  🖼 [Photo]                  │  [Tab: PII ●] [Tab: Position & Comp] [Tab: Org Chart] [Tab: Docs]│
│                              ├──────────────────────────────────────────────────────────────────┤
│  Ramesh Thorat               │  IDENTITY                                                        │
│  EMP-00412 · Badge #14412   │  Full Name        Ramesh Dinkar Thorat                           │
│  Sup-Shift · Grade L3 · ASM3 │  Date of Birth    14 Aug 1988  (Age: 37)                        │
│                              │  Gender           Male                                            │
│  ● Active · Permanent        │  Blood Type       O+                                              │
│  Unions: ✅ Factory Union (Local #47)  │  National ID      XXXX-XXXX-2841  [🔍 View — requires PIN] │
│                              │  Employee Type    Permanent                                       │
│  Joined: 15 Mar 2021        │  Join Date        15 Mar 2021  (5 yrs 4 months)                  │
│  Probation: Completed       │  Probation End    14 Sep 2021  ✅ Confirmed                       │
│                              │                                                                    │
│  Biometric: ✅ Enrolled      │  CONTACT                                                          │
│  Method: Fingerprint + Face  │  Mobile (Primary)   +91-98712 XXXXX  [🔍 View]                  │
│  Enrolled: 2021-03-14       │  Mobile (Secondary)  +91-70412 XXXXX  [🔍 View]                  │
│                              │  Emergency Contact   Sunanda Thorat (Spouse)  +91-98XXX XXXXX    │
│                              │  Address          12, Shivaji Nagar, Pimpri-Chinchwad, MH 411018 │
├──────────────────────────────┴──────────────────────────────────────────────────────────────────┤
│  AUDIT TRAIL (last 5 changes)                                          [View Full Audit Log]   │
│  2026-07-01 08:00  Grade changed L2 → L3  by Priya Nair (HR_ADMIN)  · Reason: Annual Review   │
│  2025-11-10 11:22  Dept reassigned Assembly L1 → Assembly L3  by Priya Nair  · Transfer       │
│  2024-08-20 09:14  Bank account updated  by Ramesh Thorat (ESS)  · Pending 48h verification   │
│  2024-03-12 14:05  Biometric re-enrolled (Face)  by Meena Joshi (HR_OFFICER)                  │
│  2021-03-15 10:00  Record created  by Meena Joshi (HR_OFFICER)                                 │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.3 Screen: Employee Profile — Tab 2 (Position & Compensation History)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ EMP-00412 · Ramesh Thorat  │ [PII] [Position & Comp ●] [Org Chart] [Docs]                     │
├──────────────────────────────────────────────┬──────────────────────────────────────────────────┤
│  CURRENT POSITION                            │  CURRENT PAYMENT SETTINGS                        │
│  Plant        Pune Unit-2                    │  Basic Wage       $ 2,333 / month                │
│  Department   Assembly Line 3 (ASM3)         │  Attendance Allow.$   167                        │
│  Line         Bay-D                          │  Transportation   $   100                        │
│  Shift        Sup-Shift (8h/day)             │  Seniority Bonus  $     0                        │
│  Grade        L3                             │  Total (Benefits) $ 2,600 / month                │
│  Reports To   Rajesh Pawar (EMP-00723)       │  Effective From   01 Jul 2026                    │
│  Effective    01 Jul 2026                    │  Pay Frequency    Monthly                        │
│               [✏ Initiate Position Change]   │  Currency         USD                            │
│                                              │               [✏ Add / Change Payment Line]        │
├──────────────────────────────────────────────┴──────────────────────────────────────────────────┤
│  POSITION HISTORY                                                                                │
├────────────┬────────────┬──────────────┬──────────┬──────┬──────┬────────────────────────────┤
│ VALID FROM │ VALID TO   │ DEPARTMENT   │ LINE     │ GRD  │ SHFT │ REASON                     │
├────────────┼────────────┼──────────────┼──────────┼──────┼──────┼────────────────────────────┤
│ 2026-07-01 │ Present    │ Assembly L3  │ Bay-D    │  L3  │  B2  │ PROMOTION — Annual review  │
│ 2025-11-10 │ 2026-06-30 │ Assembly L3  │ Bay-D    │  L2  │  B2  │ TRANSFER — from Assembly L1│
│ 2023-04-01 │ 2025-11-09 │ Assembly L1  │ Bay-B    │  L2  │  A1  │ GRADE UP — L1→L2 biannual  │
│ 2021-03-15 │ 2023-03-31 │ Assembly L1  │ Bay-B    │  L1  │  A1  │ NEW HIRE — onboarding      │
├────────────┴────────────┴──────────────┴──────────┴──────┴──────┴────────────────────────────┤
│  PAYMENT SETTING HISTORY                                                                          │
├────────────┬────────────┬──────────────────────┬──────────┬──────────────────────────────────┤
│ VALID FROM │ VALID TO   │ LINE                 │ VALUE    │ REASON                            │
├────────────┼────────────┼──────────────────────┼──────────┼──────────────────────────────────┤
│ 2026-07-01 │ Present    │ Basic Wage           │ $ 2,333  │ Promotion to L3                   │
│ 2026-07-01 │ Present    │ Attendance Allowance │ $   167  │ Promotion to L3                   │
│ 2025-04-01 │ 2026-06-30 │ Basic Wage           │ $ 2,000  │ Annual increment 8%                │
│ 2023-04-01 │ 2025-03-31 │ Basic Wage           │ $ 1,833  │ Grade L1→L2 revision               │
│ 2021-03-15 │ 2023-03-31 │ Basic Wage           │ $ 1,500  │ Starting salary L1                 │
└────────────┴────────────┴──────────────────────┴──────────┴────────────────────────────────────┘
```

### 6.4 Screen: Add New Employee Form

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ NEW EMPLOYEE · Step 1 of 4 — Identity & Contact       [○ Identity] [○ Position] [○ Pay] [○ Docs]│
├─────────────────────────────────────┬───────────────────────────────────────────────────────────┤
│  PHOTO                              │  IDENTITY                                                   │
│  ┌──────────┐                       │  Full Name *          [_______________________________]     │
│  │          │  [📷 Capture]         │  Date of Birth *      [DD/MM/YYYY  ▾]                      │
│  │  Preview │  [📁 Upload]          │  Gender               [Select ▾]                           │
│  │          │  Max 2MB · JPG/PNG    │  Blood Type           [Select ▾]                           │
│  └──────────┘                       │  National ID * 🔒     [___________________________] [Verify]│
│                                     │  Employee Type *      [● Permanent ○ Contract ○ Temp ○ Apprentice]│
├─────────────────────────────────────┤  Join Date *          [DD/MM/YYYY  ▾]                      │
│  ASSIGNMENT                         │  Unions               [+ Add Union]                        │
│  Plant *         [Pune Unit-2   ▾]  │                                                             │
│  Department *    [Assembly Ln 3 ▾]  │  CONTACT                                                   │
│  Production Line [Bay-D        ▾]   │  Mobile (Primary) * 🔒 [+91-__________]                   │
│  Shift *         [Sup-Shift    ▾]   │  Mobile (Secondary)  🔒 [+91-__________]                   │
│  Grade *         [L3           ▾]   │  Emergency Contact Name  [________________________]         │
│  Reports To *    [Search name… ▾]   │  Emergency Contact Mobile [+91-__________]                 │
│                                     │  Address Line 1 🔒    [_______________________________]     │
│                                     │  City / State / PIN   [___________] [___________] [______]  │
├─────────────────────────────────────┴───────────────────────────────────────────────────────────┤
│  ⚠ Fields marked 🔒 are encrypted and access-logged.  * Required fields.                        │
│  [Cancel]                                                     [Save Draft]  [Next: Position →]  │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.5 Screen: Employee Profile — Tab 6 (Disciplinary Records)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ EMP-00412 · Ramesh Thorat  │ [PII] [Contract] [Position & Comp] [Org Chart] [Docs] [Disciplinary●]│
│                                                              [+ New Disciplinary Record]         │
├──────────────┬──────────────┬──────────────┬──────────────┬─────────────────────────────────────┤
│ TOTAL RECORDS│ VERBAL       │ WRITTEN      │ SHOW CAUSE   │ SUSPENSION / TERMINATION NOTICE      │
│      2       │      0       │      1       │      0       │              0                       │
├──────────────┴──────────────┴──────────────┴──────────────┴─────────────────────────────────────┤
│  DISCIPLINARY HISTORY                                                                            │
├────────────┬──────────────┬──────────┬────────────────────────────┬──────────────┬─────┬────────┤
│ DATE       │ TYPE         │ SEVERITY │ VIOLATION                  │ ISSUED BY    │STAT │ SCAN   │
├────────────┼──────────────┼──────────┼────────────────────────────┼──────────────┼─────┼────────┤
│ 2026-05-14 │ WRITTEN_WARN │  Medium  │ Late attendance (5x/30days)│ Priya Nair   │✓CLSD│📄 View │
│            │ Ref: SP/2026/ASM3/0044                                                             │
│ 2024-11-02 │ VERBAL_WARN  │   Low    │ Improper PPE on shop floor │ HSE Officer  │✓CLSD│  —     │
│            │ Ref: WARN/2024/ASM3/0021                                                            │
├────────────┴──────────────┴──────────┴────────────────────────────┴──────────────┴─────┴────────┤
│  ✓ No open disciplinary records — Employee in good standing                                     │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

```
┌─ New Disciplinary Record ─────────────────────────────────────────────────────────────────────────┐
│  Record Type *      [Select: Verbal / Written / Show Cause / Suspension / Termination Notice ▾]  │
│  Severity *          [○ Low  ○ Medium  ○ High  ○ Critical]                                       │
│  Incident Date *     [DD/MM/YYYY ▾]           Reference No. [auto-generated]                     │
│  Violation Summary * [_______________________________________________]                            │
│  Description         [multi-line _____________________________________]                           │
│  Issued By *         [Search user… ▾]                                                             │
│                                                                                                     │
│  SCANNED HARD COPY                                                                                 │
│  ┌──────────────────────────────────────────────┐   Required for Written Warning and above         │
│  │  📷 [Scan / Capture with device camera]       │   before this record can be closed.               │
│  │  📁 [Upload file — JPG / PNG / PDF, max 10MB] │                                                    │
│  └──────────────────────────────────────────────┘                                                  │
│  Uploaded: show_cause_scan_0044.pdf  ✅ Hash verified                          [🔍 Preview] [🗑]     │
│                                                                                                     │
│  Employee Acknowledgement  [☐ Acknowledged — captured signature / ESS confirmation]               │
│                                                                                                     │
│  [Cancel]                                                              [Save as Draft]  [Submit]  │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 7. INTEGRATION CONTRACTS (OUTBOUND EVENTS)

MOD-01 publishes these events to the internal message bus. All other modules subscribe — they never call MOD-01 directly for real-time data in event-driven flows.

```
Event: EMPLOYEE_CREATED
Payload: { employee_id, emp_code, badge_no, plant_id, department_id,
           shift_id, grade_id, join_date, employee_type }
Consumed by: MOD-02 (add to eligible roster pool), MOD-03 (register badge in T&A),
             MOD-04 (add to next payroll scope), MOD-05 (create cert checklist)

Event: EMPLOYEE_UPDATED
Payload: { employee_id, changed_fields: [{field, old_value, new_value}], effective_date }
Consumed by: MOD-04 (grade/comp change triggers recalculation), MOD-02 (shift change)

Event: EMPLOYEE_POSITION_CHANGED
Payload: { employee_id, old_dept_id, new_dept_id, old_grade_id, new_grade_id,
           effective_date, change_reason }
Consumed by: MOD-04 (retroactive pay recalculation), MOD-02 (roster pool update)

Event: EMPLOYEE_CODE_CHANGED
Payload: { employee_id, old_emp_code, new_emp_code, reason: LINE_TRANSFER_REGEN, effective_at }
Consumed by: MOD-02, MOD-03, MOD-04, MOD-05 (any module caching emp_code for display must refresh it —
             none may use emp_code as a lookup key; see Section 5.1)

Event: EMPLOYEE_TERMINATED
Payload: { employee_id, emp_code, termination_date, termination_type, termination_reason, final_settlement_required }
Consumed by: MOD-02 (remove from future rosters), MOD-03 (deactivate badge),
             MOD-04 (trigger final settlement payroll), MOD-05 (archive certs)

Event: EMPLOYEE_REINSTATED
Payload: { employee_id, reinstate_date, reinstated_by }
Consumed by: MOD-02, MOD-03, MOD-04, MOD-05 (restore active status)

Event: BANK_ACCOUNT_CHANGED
Payload: { employee_id, account_id, change_type: ADD|UPDATE|DEACTIVATE, hold_until }
Consumed by: MOD-04 (48h hold before using new account for payment)

Event: DISCIPLINARY_RECORD_CREATED
Payload: { employee_id, record_id, record_type, severity, reference_no, incident_date }
Consumed by: MOD-02 (flag for roster/shift review on SUSPENSION), MOD-04 (payroll hold if suspension is without pay)

Event: DISCIPLINARY_RECORD_RESOLVED
Payload: { employee_id, record_id, status, resolved_at }
Consumed by: MOD-02 (restore roster eligibility once record is CLOSED or RESCINDED)
```

---

## 8. SECURITY & COMPLIANCE CHECKLIST

- [ ] National ID stored encrypted (AES-256-GCM), key in KMS — never in application config
- [ ] Biometric templates stored in separate biometric service, never in this module's DB
- [ ] PII field access logged to `employee_audit_log` with actor IP and user-agent
- [ ] `GET /employees/:id/documents/:docId/download` returns pre-signed URL with 30-second expiry only
- [ ] Bulk export requires HR_ADMIN role + reason code entry + is logged as a data access event
- [ ] Bank account number masked in all API responses except to PAYROLL_MGR with explicit `?unmask=true` param (separately logged)
- [ ] DPDP / GDPR right-to-erasure: `DELETE /employees/:id/pii` pseudonymizes PII fields, retains employment record shell for legal hold
- [ ] Employee consent obtained before biometric enrollment (signed form in Document Vault)
- [ ] Data retention: active records kept indefinitely; terminated records retained 7 years then purged per statutory requirement
- [ ] All API endpoints behind JWT auth + role check middleware
- [ ] Rate limiting: bulk import max 1 job per tenant per 5 minutes
- [ ] Disciplinary records and their scanned attachments visible only to HR_ADMIN, HR_OFFICER, and the employee's direct SUPERVISOR (summary fields only, no scan access)
- [ ] Scanned hard-copy disciplinary documents stored via Document Vault pipeline — encrypted at rest, SHA-256 hash-checked, signed URL download with 30-second expiry
- [ ] Disciplinary records retained per the same statutory schedule as PII, even after employee termination (legal hold)
- [ ] `emp_code` regeneration (line-scoped schemes) is transactional with the triggering `position_history` insert — no window where an employee has zero or duplicate active codes
- [ ] Every module/report that displays `emp_code` re-reads it live (or via the `EMPLOYEE_CODE_CHANGED` event) rather than caching it long-term

---

## 9. DEVELOPMENT CHECKLIST

### Phase 0 Tasks (Pre-development)
- [ ] DB schema reviewed and approved by DBA
- [ ] Encryption key management setup (AWS KMS / Azure Key Vault)
- [ ] Employee consent form template finalized with legal team
- [ ] National ID validation rules confirmed per jurisdiction
- [ ] Org structure (plants, departments, lines, cost centers) loaded as seed data

### Phase 1 Dev Tasks
- [ ] DB migrations: all tables in Section 3
- [ ] API: all endpoints in Section 4
- [ ] Business rules engine: duplicate detection, effective dating, bank account split validation
- [ ] Event publisher: all events in Section 7 to message bus
- [ ] Frontend: Master list screen (Section 6.1)
- [ ] Frontend: Employee profile tabs 1–4 (Sections 6.2–6.3)
- [ ] Frontend: Add new employee form (Section 6.4)
- [ ] Frontend: Bulk import wizard with error report
- [ ] Frontend: Duplicate detection queue resolution UI
- [ ] Frontend: Disciplinary records tab (Section 6.5) incl. scan capture/upload widget
- [ ] Frontend: Employee Code Settings screen (scheme picker, prefix/digit config) for SYSTEM_ADMIN
- [ ] Business rules: disciplinary escalation auto-flag, close-requires-scan validation (Section 5.7)
- [ ] Business rules: emp_code generation/regeneration engine for all 4 schemes (Section 5.1) — counter allocation must be race-safe (row-level lock or DB sequence per counter row)
- [ ] Audit trail: field-level capture on every PATCH
- [ ] Tests: unit tests for duplicate detection, effective dating, bank split validation
- [ ] Tests: unit tests for disciplinary escalation flagging and close-requires-scan rule
- [ ] Tests: unit tests for each emp_code scheme, incl. concurrent creation/transfer (counter race conditions)
- [ ] Tests: integration tests for all API endpoints
- [ ] Tests: E2E for create employee → position change → termination flow
- [ ] Tests: E2E for disciplinary record creation → scan upload → acknowledgement → closure
- [ ] Tests: E2E for line transfer under PREFIX_LINE_SCOPED_NUMBER and PREFIX_LINE_GLOBAL_NUMBER schemes, verifying employee_code_history

---

*MOD-01 · HRM Workforce Module · Blueprint v1.1 · Factory HRMS*  
*Next module: → [MOD-02_Roster_Shift.md] · Previous: None (root module)*
