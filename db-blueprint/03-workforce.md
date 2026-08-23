# Module 1 — Workforce (HRM)

Source: [modules/MOD-01_HRM_Workforce.md](../modules/MOD-01_HRM_Workforce.md) · Depends on: [01-core-shared.md](01-core-shared.md), [02-setting.md](02-setting.md)

Tables: EMPLOYEES, TBL_EMPLOYMENT_CONTRACT, TBL_EMPLOYEE_CONTRACT, TBL_NATIONALITY, TBL_TERMINATION, TBL_SHIFT, TBL_UNION, TBL_EMPLOYEE_UNION, TBL_EMPLOYEE_FAMILY, TBL_POSITION, TBL_SKILL, TBL_EMPLOYEE_JOB_HISTORY, TBL_GRADE, TBL_LEAVE_TYPE, TBL_EMPLOYEE_PAYMENT_SETTING, EMPLOYEE_CODE_CONFIG, EMPLOYEE_CODE_COUNTERS, EMPLOYEE_CODE_HISTORY, POSITION_HISTORY, EMPLOYEE_BANK_ACCOUNTS, EMPLOYEE_DOCUMENTS, EMPLOYEE_DISCIPLINARY_RECORDS, EMPLOYEE_WORK_ACCOMMODATIONS, EMPLOYEE_AUDIT_LOG

> Tenant-wide payment-setting catalog and defaults (`TBL_PAYMENT_SETTING`, `TBL_COMPANY_PAYMENT_SETTING`)
> moved to [02-setting.md](02-setting.md) — only the per-employee assignment table
> (`TBL_EMPLOYEE_PAYMENT_SETTING`) stays here, next to `EMPLOYEES`.

> Root module — the `employees` table is the single source of truth every other module keys off
> by `employee_id`. **`emp_code` (e.g. `EMP-00412`) is a display identifier only and can change**
> under line-scoped code schemes — never join on it. See §5.1 below.

```mermaid
erDiagram
    PLANTS ||--o{ EMPLOYEES : "assigned to"
    DEPARTMENTS ||--o{ EMPLOYEES : "assigned to"
    PRODUCTION_LINES ||--o{ EMPLOYEES : "assigned to"
    TBL_EMPLOYMENT_CONTRACT ||--o{ EMPLOYEES : "holds"
    TBL_EMPLOYMENT_CONTRACT ||--o{ TBL_EMPLOYMENT_CONTRACT : "next contract"
    EMPLOYEES ||--o{ TBL_EMPLOYEE_CONTRACT : "has"
    TBL_EMPLOYMENT_CONTRACT ||--o{ TBL_EMPLOYEE_CONTRACT : "type used"
    TBL_NATIONALITY ||--o{ EMPLOYEES : "holds"
    EMPLOYEES ||--o| TBL_TERMINATION : "has"
    TBL_SHIFT ||--o{ EMPLOYEES : "assigned to"
    TBL_SHIFT ||--o{ POSITION_HISTORY : "assigned to"
    TBL_SHIFT ||--o| TBL_SHIFT : "weekend/holiday alternate"
    EMPLOYEES ||--o{ TBL_EMPLOYEE_UNION : "holds"
    TBL_UNION ||--o{ TBL_EMPLOYEE_UNION : "has members"
    EMPLOYEES ||--o{ TBL_EMPLOYEE_FAMILY : "has"
    EMPLOYEES ||--o{ TBL_EMPLOYEE_JOB_HISTORY : "has"
    TBL_POSITION ||--o{ TBL_EMPLOYEE_JOB_HISTORY : "held"
    TBL_POSITION ||--o{ POSITION_HISTORY : "held"
    TBL_SKILL ||--o{ TBL_EMPLOYEE_JOB_HISTORY : "used"
    TBL_GRADE ||--o{ EMPLOYEES : "assigned to"
    TBL_GRADE ||--o{ POSITION_HISTORY : "assigned to"
    EMPLOYEES ||--o{ EMPLOYEES : "reports to"
    EMPLOYEES ||--o{ POSITION_HISTORY : "has"
    EMPLOYEES ||--o{ TBL_EMPLOYEE_PAYMENT_SETTING : "has"
    TBL_PAYMENT_SETTING ||--o{ TBL_EMPLOYEE_PAYMENT_SETTING : "assigned via"
    TBL_PAYMENT_SETTING ||--o{ TBL_COMPANY_PAYMENT_SETTING : "tenant default via"
    TBL_COMPANY_PAYMENT_SETTING ||--o{ TBL_EMPLOYEE_PAYMENT_SETTING : "copied into on create"
    EMPLOYEES ||--o{ EMPLOYEE_BANK_ACCOUNTS : "has"
    EMPLOYEES ||--o{ EMPLOYEE_DOCUMENTS : "has"
    EMPLOYEES ||--o{ EMPLOYEE_DISCIPLINARY_RECORDS : "has"
    EMPLOYEES ||--o{ EMPLOYEE_WORK_ACCOMMODATIONS : "has"
    EMPLOYEES ||--o{ EMPLOYEE_AUDIT_LOG : "has"
    EMPLOYEES ||--o{ EMPLOYEE_CODE_HISTORY : "has held"
    EMPLOYEE_DISCIPLINARY_RECORDS ||--o{ EMPLOYEE_DOCUMENTS : "scan attached via doc_type=DISCIPLINARY_SCAN"
    TENANTS ||--|| EMPLOYEE_CODE_CONFIG : "configures"
    TENANTS ||--o{ EMPLOYEE_CODE_COUNTERS : "tracks"
    PRODUCTION_LINES ||--o{ EMPLOYEE_CODE_COUNTERS : "scopes (line-scoped scheme only)"
```

## EMPLOYEES

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK — the only stable FK target; `emp_code` is not (see note above) |
| emp_code | VARCHAR(30) | Human-readable, e.g. `EMP-00412`; UNIQUE per tenant, **not** globally, **not** immutable |
| emp_code_seq_no | INTEGER | Numeric portion of emp_code, kept separate from any line-derived prefix |
| badge_no | VARCHAR(8) | UNIQUE — physical badge / biometric key |
| national_id ★ | VARCHAR(20) | Encrypted at rest (AES-256) |
| national_id_hash | VARCHAR(64) | SHA-256, UNIQUE — duplicate detection without decrypting |
| full_name | VARCHAR(120) | |
| preferred_name | VARCHAR(60) | |
| date_of_birth | DATE | |
| gender | VARCHAR(20) | |
| blood_type | VARCHAR(5) | |
| photo_url | TEXT | Encrypted blob reference |
| mobile_primary ★ | VARCHAR(20) | Encrypted |
| mobile_secondary ★ | VARCHAR(20) | Encrypted |
| emergency_contact_name | VARCHAR(80) | |
| emergency_contact_mobile ★ | VARCHAR(20) | Encrypted |
| address_line1 ★ / address_line2 ★ | VARCHAR(120) / VARCHAR(80) | Encrypted |
| city / state / postal_code | VARCHAR | |
| employment_contract_id | UUID | FK → tbl_employment_contract(id) — replaces legacy `employee_type` enum; drives contract duration and default basic salary |
| basic_wage_monthly | DECIMAL(12,2) | Denormalized current value; source of truth is `position_history` (§POSITION_HISTORY below) — read at calc time by `PAY_ADVANCES.basic_wage_monthly` (§PAY_ADVANCES, [06-payroll.md](06-payroll.md)) and `OT_SETTLEMENT_LINES.basic_wage_monthly` (§OT_SETTLEMENT_LINES, [06b-ot-settlement.md](06b-ot-settlement.md)), both of which snapshot it so a later comp change doesn't retroactively alter an already-calculated record |
| overtime_basic_wage_monthly | DECIMAL(12,2) | Nullable — OT-specific override; denormalized current value, source of truth is `position_history` (§POSITION_HISTORY below); when set, `OT_SETTLEMENT_LINES.basic_wage_monthly` snapshots this value instead of `basic_wage_monthly` (§OT_SETTLEMENT_LINES, [06b-ot-settlement.md](06b-ot-settlement.md)) |
| pay_frequency | ENUM | MONTHLY / WEEKLY / BIWEEKLY, default MONTHLY — moved from the old `COMPENSATION_HISTORY` (employee-level, not per pay-line) |
| currency | CHAR(3) | Default USD — moved from the old `COMPENSATION_HISTORY` |
| nationality_id | UUID | FK → tbl_nationality(id) |
| join_date | DATE | |
| probation_end_date | DATE | |
| employee_status | ENUM | ACTIVE / PROBATION / SUSPENDED / TERMINATED, default ACTIVE |
| plant_id | UUID | FK → plants(id) — denormalized current value; source of truth is position_history |
| department_id | UUID | FK → departments(id) — denormalized |
| line_id | UUID | FK → production_lines(id) — denormalized |
| shift_id | UUID | FK → tbl_shift(id) — denormalized; see §TBL_SHIFT below |
| grade_id | UUID | FK → tbl_grade(id) |
| reports_to_id | UUID | FK → employees(id), self-referencing |
| labor_book_no | VARCHAR(30) | Nullable |
| hazardous_duty_flag | BOOLEAN | |
| biometric_enrolled | BOOLEAN | |
| biometric_enrolled_at | TIMESTAMPTZ | |
| biometric_method | VARCHAR(20) | FINGERPRINT / FACE / RFID / PIN — templates themselves live in a separate biometric service, never here |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |
| is_archived / archived_at / archived_by | BOOLEAN / TIMESTAMPTZ / UUID | Soft delete |

★ = PII, encrypted at rest (AES-256, KMS-managed key) per §5.8.
Indexes: unique `(tenant_id, emp_code)`; `badge_no`; `(plant_id, department_id)`; `employee_status` (partial, non-archived); `tenant_id`; `national_id_hash`.

## TBL_EMPLOYEE_CONTRACT

> Per-employee contract history — each row is one contract instance, of the type defined by `tbl_employment_contract` (still undefined — see note below). Supports renewals over time (one employee can have multiple rows).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| employment_contract_id | UUID | FK → tbl_employment_contract(id) — contract type; that table is referenced throughout this doc but not yet defined |
| contract_from | DATE | |
| contract_to | DATE | |
| duration | SMALLINT | Months |
| status | ENUM | ACTIVE / EXPIRED / RENEWED / TERMINATED, default ACTIVE |
| basic_salary | DECIMAL(12,2) | |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id, contract_from DESC)`.

## TBL_TERMINATION

> One-to-one with `employees` — replaces the old `termination_date` / `termination_reason` columns on `EMPLOYEES`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id), UNIQUE — enforces one-to-one |
| notice_date | DATE | |
| termination_date | DATE | |
| termination_type | ENUM | RESIGNED / TERMINATED / ABANDONMENT |
| termination_reason | TEXT | |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

Indexes: unique `(employee_id)`; `tenant_id`.

## TBL_SHIFT

> The attendance policy an employee is assigned to (e.g. `MS` morning policy, `NS` night policy),
> used to calculate monthly attendance compliance. Each policy is built from one or more `SHIFT_TYPES`
> *segments* in [04-roster-shift.md](04-roster-shift.md) — e.g. `MS` = `MS-1` 07:00–11:00 + `MS-2`
> 12:00–16:00; `NS` = `NS-1` 20:00–24:00 + `NS-2` 01:00–05:00 — via `shift_types.shift_id`.
> `total_limited_come_late_and_leave_early_per_month` is meant to drive
> [05-time-attendance.md](05-time-attendance.md)'s late-accumulation auto-absence rule, which
> currently hardcodes a 3-lates/month threshold instead of reading it from here — open reconciliation item.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(60) | e.g. `MS`, `NS` |
| working_day_per_month | SMALLINT | |
| working_hour_per_day | DECIMAL(4,2) | |
| total_limited_come_late_and_leave_early_per_month | SMALLINT | Max allowed late-arrival/early-leave occurrences per month before penalty/escalation |
| weekend_holiday_alternate_shift_id | UUID | FK → tbl_shift(id), self-referencing, nullable — policy MOD-02 auto-roster switches an employee to on weekends/holidays; NULL = no auto-jump |
| off_day | SMALLINT | Weekly rest day, 0=Sunday..6=Saturday, default 0 (Sunday) — MOD-02 auto-assigns `OFF` on this weekday |
| is_active | BOOLEAN | Default true |
| tenant_id | UUID | FK → tenants(id) |
| created_at | TIMESTAMPTZ | |

Indexes: `tenant_id`.

## TBL_UNION

> Master list of unions a tenant's employees may belong to.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(80) | |
| other_name | VARCHAR(80) | Alias / alternate name, nullable |
| local_no | VARCHAR(20) | |
| contribute_fee | DECIMAL(10,2) | Membership fee |
| tenant_id | UUID | FK → tenants(id) |

## TBL_EMPLOYEE_UNION

> An employee can belong to multiple unions simultaneously (e.g. Cambodia) — many-to-many between
> `EMPLOYEES` and `TBL_UNION`. Replaces the old `union_member` / `union_local_no` columns on
> `EMPLOYEES`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| union_id | UUID | FK → tbl_union(id) |
| date_of_joined | DATE | |
| dis_active | BOOLEAN | true = active membership, default true |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id)`; `(union_id)`.

## TBL_EMPLOYEE_FAMILY

> Employee's family members / dependents (father, mother, spouse, children).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| family_type | ENUM | FATHER / MOTHER / SPOUSE / CHILD |
| name | VARCHAR(120) | |
| other_name | VARCHAR(120) | Alias / maiden name, nullable |
| date_of_birth | DATE | |
| telephone ★ | VARCHAR(20) | Encrypted |
| job | VARCHAR(80) | Occupation |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id)`.

## TBL_POSITION

> Master list of job titles/positions — used both by `TBL_EMPLOYEE_JOB_HISTORY` (prior employers) and `POSITION_HISTORY.position_id` (positions held within this company).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(80) | |
| tenant_id | UUID | FK → tenants(id) |

## TBL_SKILL

> Master list of skills — used by `TBL_EMPLOYEE_JOB_HISTORY`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(80) | |
| tenant_id | UUID | FK → tenants(id) |

## TBL_GRADE

> Master list of grades — replaces the old free-text `grade` (`L1`–`L5`) columns on `EMPLOYEES` and `POSITION_HISTORY`.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(20) | e.g. `L3` |
| other_name | VARCHAR(80) | e.g. `Senior Technician` |
| point | SMALLINT | Ranking/weight, used to compare grades (promotion/demotion) |
| tenant_id | UUID | FK → tenants(id) |

## TBL_LEAVE_TYPE

> Master list of leave types — replaces the old free-text/ENUM `leave_type` columns on
> `LEAVE_REQUESTS` (05-time-attendance.md), `ESS_LEAVE_REQUESTS`, and `LEAVE_BALANCES` (09-ess.md).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(80) | e.g. "Annual Leave" |
| other_name | VARCHAR(80) | Alias / alternate name, nullable |
| abbreviation | VARCHAR(10) | e.g. "AL", "SL" |
| payment_by_percentage | DECIMAL(5,2) | % of regular pay during this leave type, e.g. 100 (full pay), 50 (half pay) |
| deduct_from_annual_leave_entitle | BOOLEAN | true if taking this leave type deducts from the employee's annual leave entitlement, default false |
| tenant_id | UUID | FK → tenants(id) |

## TBL_EMPLOYEE_JOB_HISTORY

> Employee's prior work experience (before joining this company) — resume/CV data.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| company_name | VARCHAR(120) | |
| employment_year | VARCHAR(20) | e.g. `2018-2020` |
| position_id | UUID | FK → tbl_position(id) |
| skill_id | UUID | FK → tbl_skill(id) |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id)`.

## EMPLOYEE_CODE_CONFIG

> One row per tenant — chooses the `emp_code` generation scheme (§5.1: `NUMBER_ONLY`,
> `PREFIX_GLOBAL_NUMBER`, `PREFIX_LINE_SCOPED_NUMBER`). Down to these 3 patterns — the previously
> considered fourth combination, a line-derived prefix paired with a single tenant-wide (not
> per-line) counter, added a distinct `EMPLOYEE_CODE_COUNTERS` shape for a combination no factory
> here actually asked for; dropped rather than carried as unused surface.
>
> **`transfer_line_change_emp_code`** only matters under `PREFIX_LINE_SCOPED_NUMBER` — the other two
> schemes have no line-derived component for a transfer to regenerate. Default true (today's
> behavior): a production-line transfer closes the employee's current `EMPLOYEE_CODE_HISTORY` row
> and opens a new one against the destination line's counter, `change_reason =
> LINE_TRANSFER_REGEN`. `false` keeps the employee's `emp_code` fixed across line transfers instead
> — the badge/paperwork code no longer tracks which line issued it.

| Column | Type | Notes |
|---|---|---|
| tenant_id | UUID | PK, FK → tenants(id) — one config row per tenant |
| scheme | ENUM | `NUMBER_ONLY` / `PREFIX_GLOBAL_NUMBER` / `PREFIX_LINE_SCOPED_NUMBER`, default `PREFIX_GLOBAL_NUMBER` |
| static_prefix | VARCHAR(20) | Default `EMP`; used by PREFIX_GLOBAL_NUMBER only |
| number_digit_length | SMALLINT | 4 or 5 — zero-padded width of the numeric portion, e.g. `0001` vs `00001`; default 5 |
| separator | VARCHAR(3) | Default `-` |
| transfer_line_change_emp_code | BOOLEAN | Default true — under `PREFIX_LINE_SCOPED_NUMBER`, whether a line transfer regenerates `emp_code`; see table note above. No-op under the other two schemes |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

## EMPLOYEE_CODE_COUNTERS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| line_id | UUID | FK → production_lines(id), nullable — NULL = tenant-wide counter; set = per-line counter (line-scoped scheme only) |
| last_seq_no | INTEGER | Default 0 |
| updated_at | TIMESTAMPTZ | |

Indexes: unique `(tenant_id)` where line_id IS NULL; unique `(tenant_id, line_id)` where line_id IS NOT NULL.

## EMPLOYEE_CODE_HISTORY

> Every `emp_code` an employee has ever held — required because line-scoped schemes regenerate it on transfer.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| emp_code | VARCHAR(30) | |
| line_id | UUID | FK → production_lines(id) — line context when this code was assigned |
| valid_from / valid_to | TIMESTAMPTZ / TIMESTAMPTZ | valid_to NULL = current code |
| change_reason | ENUM | INITIAL_ASSIGN / LINE_TRANSFER_REGEN |
| tenant_id | UUID | FK → tenants(id) |

Indexes: unique `(employee_id)` where valid_to IS NULL (exactly one current code); `(tenant_id, emp_code)` lookup.

## POSITION_HISTORY

> Effective-dated. On every position change, the previous row's `valid_to` is closed (`change_date - 1`) and a new row opened — never mutate in place. Also the historized source of truth for
> `basic_wage_monthly`/`overtime_basic_wage_monthly` — a wage adjustment closes the current row and
> opens a new one the same way a transfer or promotion does, so both current org placement and
> current comp share one history/query path instead of wage changes silently overwriting a flat
> `EMPLOYEES` column with no trail. **Resolving either wage as of a given date** (not "today") is
> `SELECT ... WHERE employee_id = ? AND valid_from <= :apply_date ORDER BY valid_from DESC LIMIT 1`
> — no `valid_to` filter needed since rows are contiguous/non-overlapping by construction. Any
> record whose own subject date can predate the day it's calculated on (§OT_SETTLEMENT_LINES,
> [06b-ot-settlement.md](06b-ot-settlement.md); §PAY_ADVANCES, [06-payroll.md](06-payroll.md)) must
> resolve its wage this way rather than reading `EMPLOYEES`'s current denormalized column, so a wage
> change made after that subject date doesn't retroactively bleed into it.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| valid_from / valid_to | DATE / DATE | valid_to NULL = current/open-ended |
| plant_id | UUID | FK → plants(id) |
| department_id | UUID | FK → departments(id) |
| line_id | UUID | FK → production_lines(id) |
| shift_id | UUID | FK → tbl_shift(id) |
| grade_id | UUID | FK → tbl_grade(id) |
| position_id | UUID | FK → tbl_position(id) |
| reports_to_id | UUID | FK → employees(id) |
| basic_wage_monthly | DECIMAL(12,2) | Full monthly basic wage effective for this row's `valid_from`–`valid_to` span |
| overtime_basic_wage_monthly | DECIMAL(12,2) | Nullable — OT-specific override effective for this row's span; see `EMPLOYEES.overtime_basic_wage_monthly` note above |
| change_reason | VARCHAR(120) | e.g. PROMOTION / TRANSFER / RESTRUCTURE / PROBATION_CONFIRMED / WAGE_ADJUSTMENT |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id, valid_from DESC)`; `(valid_from, valid_to)`.

## TBL_EMPLOYEE_PAYMENT_SETTING

> Which `TBL_PAYMENT_SETTING` (§TBL_PAYMENT_SETTING, [02-setting.md](02-setting.md)) lines apply to
> a given employee, and their base value/rate. Seeded on
> employee creation (or an explicit HR Admin re-sync) by copying the tenant's current
> `TBL_COMPANY_PAYMENT_SETTING` rows (§TBL_COMPANY_PAYMENT_SETTING, [02-setting.md](02-setting.md))
> — from there, HR Admin adds or removes lines per
> employee; a copy is a starting point, not a constraint on what an employee can end up with.
> Effective-dated, same pattern as `POSITION_HISTORY` — adding/removing a line, or changing its
> value, closes the current row (`valid_to`) and opens a new one rather than mutating in place, so
> full compensation history is preserved. An employee simply has no row for a line they don't
> receive (e.g. no `TRANSPORTATION_ALLOWANCE` row = doesn't get it) — no separate opt-out flag
> needed.
>
> **Note:** there is no single `total_ctc` column anymore (unlike the old `COMPENSATION_HISTORY`).
> Total compensation for a given date is `SUM(value)` across that employee's active `BENEFIT`
> category rows — compute it at query/application time, not as a stored generated column.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| payment_setting_id | UUID | FK → tbl_payment_setting(id) |
| value | DECIMAL(12,2) | Base amount/rate for this employee on this line; input to the formula when `calc_type = FORMULA` (e.g. the multiplier base for `OVERTIME_WAGE`) |
| valid_from / valid_to | DATE / DATE | valid_to NULL = current |
| change_reason | VARCHAR(120) | |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| approved_by | UUID | FK → users(id) — must differ from created_by (§5.3) |
| tenant_id | UUID | FK → tenants(id) |

Indexes: unique `(employee_id, payment_setting_id)` where valid_to IS NULL (one active row per line per employee); `(employee_id, valid_from DESC)`.

## EMPLOYEE_BANK_ACCOUNTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| account_holder | VARCHAR(120) | |
| bank_name | VARCHAR(80) | |
| account_no ★ | TEXT | Encrypted; displayed masked (`XXXX XXXX 1234`) |
| ifsc_code / swift_code | VARCHAR(12) | |
| account_type | VARCHAR(20) | Default SAVINGS |
| split_pct | DECIMAL(5,2) | Default 100.00 — all active accounts for an employee must sum to exactly 100 |
| is_primary | BOOLEAN | Default true; minimum 1 primary account required |
| is_active | BOOLEAN | Default true |
| verified_at / verified_by | TIMESTAMPTZ / UUID | verified_by FK → users(id) |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Any change triggers a 48h hold before payroll may use the new account (§5.5, fraud prevention).

## EMPLOYEE_DOCUMENTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| doc_type | VARCHAR(40) | ID_PROOF / ADDRESS_PROOF / EDUCATION / MEDICAL_FIT / BANK_PROOF / RELIEVING_LETTER / PHOTO / DISCIPLINARY_SCAN |
| doc_label | VARCHAR(80) | |
| file_url | TEXT | Encrypted blob reference |
| file_hash | VARCHAR(64) | SHA-256 integrity check |
| mime_type | VARCHAR(60) | |
| expiry_date | DATE | Nullable |
| is_verified / verified_by / verified_at | BOOLEAN / UUID / TIMESTAMPTZ | verified_by FK → users(id) |
| uploaded_at / uploaded_by | TIMESTAMPTZ / UUID | uploaded_by FK → users(id) |
| is_current | BOOLEAN | Default true; false when superseded |
| disciplinary_record_id | UUID | FK → employee_disciplinary_records(id), nullable — set when doc_type = DISCIPLINARY_SCAN |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id, doc_type)`; `expiry_date` (partial, current+has expiry); `disciplinary_record_id` (partial).

## EMPLOYEE_DISCIPLINARY_RECORDS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| record_type | ENUM | VERBAL_WARNING / WRITTEN_WARNING / SHOW_CAUSE_NOTICE / SUSPENSION / TERMINATION_NOTICE |
| severity | ENUM | LOW / MEDIUM / HIGH / CRITICAL, default LOW |
| reference_no | VARCHAR(40) | Server-generated, UNIQUE per tenant, format `<TYPE>/<YEAR>/<DEPT>/<SEQ>` |
| incident_date | DATE | |
| violation_summary | VARCHAR(200) | |
| description | TEXT | |
| issued_by / issued_at | UUID / TIMESTAMPTZ | issued_by FK → users(id) |
| acknowledged_by_employee / acknowledged_at | BOOLEAN / TIMESTAMPTZ | |
| status | ENUM | OPEN / UNDER_INVESTIGATION / CLOSED / APPEALED / RESCINDED, default OPEN |
| resolution_notes / resolved_by / resolved_at | TEXT / UUID / TIMESTAMPTZ | resolved_by FK → users(id) |
| expiry_date | DATE | After which record no longer counts toward escalation |
| tenant_id | UUID | FK → tenants(id) |

`WRITTEN_WARNING`+ requires a scan (`employee_documents.doc_type = DISCIPLINARY_SCAN`) before `status` can move to `CLOSED`. 3+ open records of `WRITTEN_WARNING`+ in a rolling 12 months auto-flags for HR escalation (§5.7).
Indexes: unique `(tenant_id, reference_no)`; `(employee_id, incident_date DESC)`; `status` (partial, open records).

## EMPLOYEE_WORK_ACCOMMODATIONS

> Time-bound protected-status accommodations that MOD-03 attendance calc must honor when computing
> `early_depart_min` (see [05-time-attendance.md](05-time-attendance.md) §ATTENDANCE_SEGMENTS).

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| accommodation_type | ENUM | PREGNANCY / DISABILITY / POST_MATERNITY |
| early_leave_minutes | SMALLINT | Minutes an early clock-out is excused before it counts as EARLY_DEPART; default by type — 15 for PREGNANCY/DISABILITY, 30 for POST_MATERNITY — but stored per row so it can be overridden |
| effective_from | DATE | |
| effective_to | DATE | Nullable — NULL for DISABILITY (ongoing unless revoked); required for PREGNANCY (expected delivery/confirmed end) and POST_MATERNITY (statutory window after return from maternity leave) |
| supporting_doc_id | UUID | FK → employee_documents(id), nullable — medical certificate backing the accommodation |
| status | ENUM | ACTIVE / EXPIRED / REVOKED, default ACTIVE |
| approved_by / approved_at | UUID / TIMESTAMPTZ | approved_by FK → users(id) — HR sign-off |
| notes | TEXT | |
| created_at | TIMESTAMPTZ | |
| tenant_id | UUID | FK → tenants(id) |

Only one `ACTIVE` row per `(employee_id, accommodation_type)` at a time. `POST_MATERNITY` rows are normally
created automatically off the employee's `MATERNITY` `leave_requests` return date (§05-time-attendance.md),
with `effective_to` = return date + the statutory window; a supervisor can still create one manually. Rows
past `effective_to` are swept to `EXPIRED` by a daily job rather than deleted, preserving the accommodation
history.
Indexes: `(employee_id, status)`; unique partial `(employee_id, accommodation_type)` where `status = 'ACTIVE'`.

## EMPLOYEE_AUDIT_LOG

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| employee_id | UUID | FK → employees(id) |
| action | VARCHAR(40) | CREATE / UPDATE / TERMINATE / ARCHIVE / RESTORE / BIOMETRIC_ENROLL / DOC_UPLOAD / DISCIPLINARY_RECORD_CREATE / DISCIPLINARY_RECORD_UPDATE / DISCIPLINARY_SCAN_UPLOAD / EMP_CODE_REGENERATE |
| field_name | VARCHAR(80) | NULL for whole-record actions |
| old_value / new_value | TEXT | Encrypted if the field is PII |
| changed_by / changed_at | UUID / TIMESTAMPTZ | changed_by FK → users(id) |
| change_reason | TEXT | |
| ip_address | INET | |
| user_agent | TEXT | |
| tenant_id | UUID | FK → tenants(id) |

Indexes: `(employee_id, changed_at DESC)`; `(changed_by, changed_at DESC)`.

---

*Prev: ← [02-setting.md](02-setting.md) · Next: → [04-roster-shift.md](04-roster-shift.md)*
