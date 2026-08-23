# Factory HRMS — Database Schema Blueprint

Generated from [modules/](../modules/) (MOD-01 through MOD-07), which already contain full Postgres
DDL in each file's §3 DATA MODEL. This blueprint re-organizes that DDL into the same
per-module, table-summary format as [blueprint/](../blueprint/) (the separate Cambodia
garment-factory schema) so the two are easy to compare and edit side by side.

> Every table here already uses **`employee`** terminology (`employees`, `employee_id`, ...) —
> `modules/MOD-01_HRM_Workforce.md` was already renamed from `worker` in its v1.1 pass. This is
> unrelated to and does not touch [blueprint/](../blueprint/), which is a separate Cambodia
> garment-factory schema still using `WORKERS`/`worker_id` by design.

## Module Index

| # | File | Tables |
|---|---|---|
| 0 | [01-core-shared.md](01-core-shared.md) | TENANTS, USERS, PLANTS, DEPARTMENTS, PRODUCTION_LINES, COST_CENTERS |
| 1 | [02-setting.md](02-setting.md) | TBL_PAYMENT_SETTING, TBL_COMPANY_PAYMENT_SETTING, ANNUAL_LEAVE_PAYMENT_SETTING, ANNUAL_LEAVE_ENTITLE_SETTING, SENIORITY_BONUS_SETTING, SALARY_TAX_SETTING, MATERNITY_LEAVE_PAYMENT_SETTING, CONTRACT_SEVERANCE_SETTING, SENIORITY_PAYMENT_SETTING, PROFILE_SETTING |
| 2 | [03-workforce.md](03-workforce.md) | EMPLOYEES, EMPLOYEE_CODE_CONFIG, EMPLOYEE_CODE_COUNTERS, EMPLOYEE_CODE_HISTORY, POSITION_HISTORY, TBL_EMPLOYEE_PAYMENT_SETTING, EMPLOYEE_BANK_ACCOUNTS, EMPLOYEE_DOCUMENTS, EMPLOYEE_DISCIPLINARY_RECORDS, EMPLOYEE_AUDIT_LOG, and others — see file for full list |
| 3 | [04-roster-shift.md](04-roster-shift.md) | SHIFT_TYPES, ROSTER_ENTRIES, SHIFT_SWAP_REQUESTS, HOLIDAY_CALENDAR, OT_USAGE_SUMMARY |
| 4 | [05-time-attendance.md](05-time-attendance.md) | CLOCK_EVENTS, ATTENDANCE_RECORDS, ATTENDANCE_SEGMENTS, ATTENDANCE_INTERVALS, LEAVE_REQUESTS, LEAVE_REQUEST_LINES, PRODUCTION_TARGET_ACHIEVEMENTS, BIOMETRIC_DEVICES, ATTENDANCE_SETTING |
| 5 | [06-payroll.md](06-payroll.md) *(+6 sibling files, see below)* | PAY_RUNS, PAY_LINES, PAY_LINE_DETAIL, PAY_ADVANCES, PAYSLIPS, and 18 more across the sibling files — 23 tables total (policy config for the sibling flows lives in [02-setting.md](02-setting.md) instead) |
| 6 | [07-compliance-safety.md](07-compliance-safety.md) | CERT_TYPES, EMPLOYEE_CERTS, SAFETY_INCIDENTS, TRAINING_PROGRAMS, TRAINING_SESSIONS, TRAINING_ATTENDANCE |
| 7 | [08-analytics.md](08-analytics.md) | COST_SNAPSHOTS, ATTENDANCE_SNAPSHOTS, HEADCOUNT_SNAPSHOTS, BUDGET_PLANS, SAFETY_SNAPSHOTS |
| 8 | [09-ess.md](09-ess.md) | ESS_LEAVE_REQUESTS, ESS_LEAVE_REQUEST_LINES, LEAVE_BALANCES, ESS_NOTIFICATIONS, PROFILE_EDIT_REQUESTS |

79 tables total across 15 files (incl. 1 materialized view, `ot_usage_summary`). Module 5 (Payroll)
alone got large enough to split across 7 files by flow — [06-payroll.md](06-payroll.md) is the
entry point (core: `PAY_RUNS`/`PAY_LINES`/`PAY_ADVANCES`/`PAYSLIPS`), then
[06b-ot-settlement.md](06b-ot-settlement.md), [06c-meal-allowance.md](06c-meal-allowance.md),
[06d-annual-leave.md](06d-annual-leave.md), [06e-maternity-leave.md](06e-maternity-leave.md),
[06f-contract-severance.md](06f-contract-severance.md), and
[06g-seniority_payment.md](06g-seniority_payment.md) each cover one off-cycle settlement flow.
[02-setting.md](02-setting.md) (module 1) collects the tenant-wide policy/rate config tables out of
modules 1 and 5 — `TBL_PAYMENT_SETTING`/`TBL_COMPANY_PAYMENT_SETTING` out of
[03-workforce.md](03-workforce.md), and `ANNUAL_LEAVE_PAYMENT_SETTING`/
`MATERNITY_LEAVE_PAYMENT_SETTING`/`CONTRACT_SEVERANCE_SETTING`/`SENIORITY_PAYMENT_SETTING` out of the
payroll sibling files — so tenant configuration lives in one place regardless of which module drives
it.

## Module Dependency Order

Same directionality as each module doc's "Depends on" header — build/migrate in this order:

```mermaid
graph LR
  CORE["0 · Core & Shared"] --> SET["1 · Settings"]
  CORE --> WF["2 · Workforce"]
  SET --> WF
  WF --> RS["3 · Roster & Shift"]
  RS --> TA["4 · Time & Attendance"]
  WF --> TA
  CORE --> TA
  SET --> PR["5 · Payroll"]
  TA --> PR
  RS --> PR
  WF --> CS["6 · Compliance & Safety"]
  TA --> CS
  WF --> AN["7 · Analytics"]
  RS --> AN
  TA --> AN
  PR --> AN
  CS --> AN
  WF --> ESS["8 · ESS"]
  RS --> ESS
  TA --> ESS
  PR --> ESS
  CS --> ESS
```

Modules 5–8 mostly integrate via **events**, not direct foreign keys, e.g. `EMPLOYEE_CREATED`,
`ATTENDANCE_LOCKED`, `COST_SUMMARY_READY` — see each module file's source doc §7 (INTEGRATION
CONTRACTS) for the full event catalogue. The FKs shown in each file's ER diagram are the
in-database relationships only.

## Key Cross-Cutting Rule: `employees.id` vs `emp_code`

`emp_code` (e.g. `EMP-00412`) is a **display identifier that can change** under line-scoped code
schemes (see [03-workforce.md](03-workforce.md) §EMPLOYEE_CODE_CONFIG). Every table in every
module below is keyed on `employee_id UUID REFERENCES employees(id)` — never on `emp_code`. If
you add a new table, follow the same rule.

## Known Inconsistencies to Reconcile

The source `modules/*.md` files were evidently drafted against two different reference markets and
were never fully reconciled — worth resolving before you build on top of this blueprint:

- **Jurisdiction / currency**: [03-workforce.md](03-workforce.md) `employees.currency` defaults to
  `USD` and models India-style fields (`national_id` per Aadhaar). [06-payroll.md](06-payroll.md),
  [04-roster-shift.md](04-roster-shift.md), and [07-compliance-safety.md](07-compliance-safety.md)
  are built entirely around **Indonesian** statutory rules instead — BPJS, PPh21 TER,
  `UU Ketenagakerjaan`, `PP 35/2021`, Disnaker reporting, Rupiah amounts in wireframes. Meanwhile
  `tbl_payment_setting`'s example codes (§TBL_PAYMENT_SETTING, [02-setting.md](02-setting.md)) lean **Cambodia**. Pick one
  jurisdiction (or lean fully into `tbl_payment_setting` being tenant-configurable per jurisdiction)
  before implementing payroll.
- ~~**`tbl_payment_setting`/`tbl_employee_payment_setting` vs `pay_lines` allowance columns don't
  line up 1:1**~~ — resolved: `pay_lines`' named earning/employee-deduction columns
  (`hazard_allowance`/`tool_allowance`/`meal_allowance`/`shift_premium`/`pph21`/`bpjs_*_employee`/
  ...) are gone, replaced by `PAY_LINE_DETAIL` rows against `tbl_payment_setting` codes
  ([06-payroll.md](06-payroll.md) §PAY_LINE_DETAIL). A later rearrangement narrowed `pay_lines`
  further, to a fixed set of org/comp-base snapshot columns plus `PAY_LINE_DETAIL`-backed lookups —
  `bpjs_*_employer`, `ptkp_status`/`ter_*`/`annual_income_est` are no longer hardcoded there either
  (§PAY_LINES, [06-payroll.md](06-payroll.md), "Open item") — employer cost still has no
  `BENEFIT`/`LOSS`/`TOTAL` category to live under, and the tax fields remain `SALARY_TAX`'s formula
  *inputs* rather than a stored column, but neither has a persisted home now. This doesn't resolve
  the jurisdiction pick below on its own — a Cambodia-only tenant never needed the
  Indonesia-specific `bpjs_*_employer` figures to begin with, but an Indonesia tenant that does still
  has nowhere on `pay_lines` to keep them.

---

*Next: → [01-core-shared.md](01-core-shared.md)*
