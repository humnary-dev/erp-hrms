# Module 0 — Core & Shared Entities

Tables: TENANTS, USERS, PLANTS, PLANT_REGISTRATION, PLANT_PAYROLL_CURRENCY_SETTING, DEPARTMENTS, PRODUCTION_LINES, COST_CENTERS

> ★ Not owned by any single MOD-xx doc — every module's tables carry FKs into these (`tenant_id`,
> `plant_id`, `department_id`, `line_id`, `cost_center_id`, and audit columns like `created_by`).
> They're synthesized here from those FK references plus the Org Structure screens in
> [03-workforce.md](03-workforce.md) §1.1, since no module file defines them directly.
>
> `tenants` also appears in `infra/INFRA-01_SaaS_MultiTenant_Architecture.md` as a **Control
> Plane** table (registration, billing, provisioning). For Silo-tier tenants the application DB
> is already scoped to one tenant and doesn't need a local copy. For Pool-tier tenants (shared DB
> + Row-Level Security), a thin local `tenants` row is required so `tenant_id` FKs and RLS
> policies have something in-DB to reference — see `tenant_id` note below.

```mermaid
erDiagram
    TENANTS ||--o{ USERS : "employs (staff accounts)"
    TENANTS ||--o{ PLANTS : "operates"
    PLANTS ||--|| PLANT_REGISTRATION : "has statutory profile"
    PLANTS ||--o{ PLANT_PAYROLL_CURRENCY_SETTING : "rate history for"
    PLANTS ||--o{ DEPARTMENTS : "contains"
    PLANTS ||--o{ PRODUCTION_LINES : "contains"
    PLANTS ||--o{ COST_CENTERS : "contains"
    DEPARTMENTS ||--o{ PRODUCTION_LINES : "runs"
    DEPARTMENTS ||--o{ COST_CENTERS : "maps to"
    DEPARTMENTS ||--o{ DEPARTMENTS : "parent of"
```

## TENANTS

> Local, minimal mirror of the Control Plane's `tenants` row (see note above) — just enough for
> in-app FKs and RLS. Billing/provisioning fields live only in the Control Plane DB.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK — same value as Control Plane `tenants.id` |
| slug | VARCHAR(40) | UNIQUE, e.g. `pt-steel` |
| company_name | VARCHAR(120) | |
| plan | VARCHAR(20) | TRIAL / STARTER / PROFESSIONAL / ENTERPRISE (mirrored, read-only here) |
| is_active | BOOLEAN | false once Control Plane suspends/deletes the tenant |
| created_at | TIMESTAMPTZ | |

## USERS

> System/login accounts — the actor behind every `created_by` / `approved_by` / `resolved_by` /
> `issued_by` column across all modules. Distinct from `employees` (MOD-01): a `users` row is a
> **login identity with a role**; an `employees` row is a **person on the shop floor**. An
> EMPLOYEE-role user is linked back to their employee record via `employee_id` so ESS (MOD-07)
> can resolve "me" to a person.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| email | VARCHAR(120) | UNIQUE per tenant; login identifier |
| full_name | VARCHAR(120) | |
| role | VARCHAR(30) | HR_ADMIN / HR_OFFICER / SUPERVISOR / PAYROLL_MANAGER / PLANT_MANAGER / HSE_OFFICER / FINANCE_DIRECTOR / CEO / SYSTEM_ADMIN / EMPLOYEE — see per-module role tables |
| employee_id | UUID | FK → employees(id), nullable — set for EMPLOYEE/SUPERVISOR roles that are also shop-floor workers |
| is_active | BOOLEAN | false disables login without deleting audit history |
| last_login_at | TIMESTAMPTZ | |
| mfa_enabled | BOOLEAN | |
| created_at | TIMESTAMPTZ | |

## PLANTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| code | VARCHAR(10) | e.g. `PU2` |
| name | VARCHAR(80) | e.g. "Pune Unit-2" |
| address | TEXT | |
| timezone | VARCHAR(40) | IANA tz, e.g. `Asia/Jakarta` — shift boundary math depends on this |
| is_active | BOOLEAN | |
| created_at | TIMESTAMPTZ | |

## PLANT_REGISTRATION

> One row per plant — statutory/legal factory-registration profile, kept separate from `PLANTS`
> itself (same reasoning `TBL_TERMINATION` is split out of `EMPLOYEES`, §03-workforce.md: a
> distinct, occasionally-edited concern rather than columns bolted onto the operational row every
> other module FKs against). **Per-plant, not per-tenant**: a tenant operating multiple factories
> registers each one separately with the authorities (each plant has its own Registration No.,
> owner-of-record, statutory manager names) — confirmed against real usage before modeling this as
> per-plant rather than a single tenant-wide profile.
>
> Cambodia GDT/MLVT-style factory registration fields (matches the Cambodia-jurisdiction lean
> already flagged elsewhere in this doc — `tbl_payment_setting`'s example codes,
> `00-overview.md`'s "Known Inconsistencies"): a factory typically files under a **legal name**
> distinct from `plants.name`'s short operational label, in up to three scripts (Latin/English,
> Khmer, Chinese — common for Cambodia's Chinese-owned garment factories), plus the standard
> registration/tax identifiers and the named individuals a labor inspector or tax auditor expects
> on file. `owner_nationality_id` reuses `tbl_nationality` (forward reference — defined in
> §TBL_NATIONALITY, [03-workforce.md](03-workforce.md)) rather than a free-text column, same
> master-list reuse as `employees.nationality_id`. The five manager/officer name fields
> (`general_manager_name` through `book_keeper_name`) are deliberately free text, not FKs to
> `employees` or `users` — the named individual on a statutory filing doesn't have to be a system
> user or even currently employed (e.g. an outsourced bookkeeper), and the doc's own `TBL_EMPLOYEE_JOB_HISTORY`
> already sets the precedent of free-text names for people who aren't necessarily in this system.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| plant_id | UUID | FK → plants(id), UNIQUE — enforces one-to-one |
| tenant_id | UUID | FK → tenants(id) |
| legal_name | VARCHAR(160) | Official registered name (Latin/English script) — distinct from `plants.name`'s short operational label |
| name_khmer | VARCHAR(160) | Nullable — legal name in Khmer script |
| name_chinese | VARCHAR(160) | Nullable — legal name in Chinese script |
| address | TEXT | Registered address on file with the authorities — distinct from `plants.address` |
| address_khmer | TEXT | Nullable — registered address in Khmer script (or other local-language variant) |
| logo | TEXT | Object storage key, same convention as `employees.photo_url` — not a raw URL |
| tin | VARCHAR(30) | Tax Identification Number / VAT number |
| registration_no | VARCHAR(30) | Business/enterprise registration number |
| enterprise_nature | VARCHAR(120) | e.g. "Garment Manufacturing" |
| owner_name | VARCHAR(120) | |
| owner_nationality_id | UUID | FK → tbl_nationality(id) — forward reference, defined in [03-workforce.md](03-workforce.md) §TBL_NATIONALITY |
| owner_sex | VARCHAR(20) | Free text, matches `employees.gender`'s style |
| general_manager_name | VARCHAR(120) | |
| factory_manager_name | VARCHAR(120) | |
| accountant_name | VARCHAR(120) | |
| hr_manager_name | VARCHAR(120) | |
| book_keeper_name | VARCHAR(120) | "Book Keeping Name" |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |
| updated_at / updated_by | TIMESTAMPTZ / UUID | updated_by FK → users(id) |

## PLANT_PAYROLL_CURRENCY_SETTING

> One row per plant per effective period — added 2026-08-15, in response to a request to define a
> primary payroll currency (e.g. `USD`) and secondary/local currency (e.g. `KHR`, Riel) per plant,
> plus the exchange rate between them. Effective-dated the same pattern as
> `TBL_COMPANY_PAYMENT_SETTING` (§TBL_COMPANY_PAYMENT_SETTING, [02-setting.md](02-setting.md)) —
> changing either currency or the rate closes the current row (`valid_to`) and opens a new one, so a
> past pay run's conversion is never silently recomputed by today's rate. "Current" = the row for
> that plant where `valid_to IS NULL`; resolving the rate **as of a given date** (not "today") is the
> same `valid_from <= :date ORDER BY valid_from DESC LIMIT 1` pattern `POSITION_HISTORY`
> (§POSITION_HISTORY, [03-workforce.md](03-workforce.md)) already uses for wage resolution.
>
> **Per-plant, not per-tenant** — same reasoning `PLANT_REGISTRATION` above gives for being per-plant
> instead of a single tenant-wide profile: a multi-country/multi-province tenant can have plants that
> transact in different currency pairs.
>
> **Not yet wired into `PAY_RUNS`** (§PAY_RUNS, [06-payroll.md](06-payroll.md)) — flagged as an open
> item, not resolved here: `pay_runs.exchange_rate` / `exchange_rate_for_salary_tax` /
> `exchange_rate_for_refund_plan` are still freehand fields entered per run today, and `pay_runs`
> itself carries no `plant_id` to resolve this table against (MOD-04's payroll runs aren't plant-scoped
> at all yet). The intended relationship, once that's built, is the same one-time-copy
> `TBL_COMPANY_PAYMENT_SETTING` already has to `TBL_EMPLOYEE_PAYMENT_SETTING` — this table **seeds**
> `pay_runs.exchange_rate` at run-creation time, editable per run from there, not a live FK read. Also
> open: whether `exchange_rate_for_salary_tax` (tax authorities publish their own official rate,
> per that column's existing note) should keep resolving independently or also default from here.

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| plant_id | UUID | FK → plants(id) |
| tenant_id | UUID | FK → tenants(id) |
| primary_currency | CHAR(3) | ISO 4217 code, e.g. `USD` |
| secondary_currency | CHAR(3) | ISO 4217 code, e.g. `KHR` (Riel) |
| exchange_rate | DECIMAL(12,4) | Primary → secondary rate, e.g. `4100.0000` for USD→KHR — more precision than `pay_runs.exchange_rate`'s `DECIMAL(10,2)` since Riel is typically quoted to whole/near-whole units per USD |
| valid_from / valid_to | DATE / DATE | valid_to NULL = current |
| change_reason | VARCHAR(120) | e.g. "NBC monthly rate update" |
| created_at / created_by | TIMESTAMPTZ / UUID | created_by FK → users(id) |

Indexes: unique `(plant_id)` where valid_to IS NULL (one active row per plant); `(plant_id, valid_from DESC)`.

## DEPARTMENTS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| plant_id | UUID | FK → plants(id) |
| parent_department_id | UUID | FK → departments(id), nullable — self-referencing tree for Org Structure §1.1 |
| code | VARCHAR(10) | e.g. `ASM3` |
| name | VARCHAR(80) | e.g. "Assembly Line 3" |
| authorized_headcount | INTEGER | Baseline for MOD-01 "Headcount vs. Authorized" and MOD-06 headcount snapshots |
| is_active | BOOLEAN | |

## PRODUCTION_LINES

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| plant_id | UUID | FK → plants(id) |
| department_id | UUID | FK → departments(id) |
| code | VARCHAR(10) | e.g. `Bay-D` — also usable as the line-scoped `emp_code` prefix (MOD-01 §5.1) |
| name | VARCHAR(80) | |
| section | VARCHAR(30) | e.g. cutting / sewing / QC / finishing / packing |
| is_active | BOOLEAN | |

## COST_CENTERS

| Column | Type | Notes |
|---|---|---|
| id | UUID | PK |
| tenant_id | UUID | FK → tenants(id) |
| plant_id | UUID | FK → plants(id) |
| department_id | UUID | FK → departments(id), nullable — a cost center can span departments |
| code | VARCHAR(20) | e.g. `CC-ASM3-PU2` |
| name | VARCHAR(80) | |
| is_active | BOOLEAN | |

---

*Referenced by every module below. Prev: none · Next: → [02-setting.md](02-setting.md)*
