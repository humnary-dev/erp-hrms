# Plant Payroll Currency (Primary/Secondary + Exchange Rate) — Backend Task List

**Source of truth:** [db-blueprint/01-core-shared.md](../db-blueprint/01-core-shared.md) §PLANT_PAYROLL_CURRENCY_SETTING — added 2026-08-15, in response to a request to define a primary payroll currency (e.g. `USD`) and secondary/local currency (e.g. `KHR`, Riel) per plant, with an exchange rate between them, for use in payroll/payment calculations.
**Depends on:** `plants` table (migration `000001`, already built).
**Cross-reference:** [db-blueprint/06-payroll.md](../db-blueprint/06-payroll.md) §PAY_RUNS `exchange_rate` — see Phase 3/open item below; MOD-04 (`PAY_RUNS`) doesn't exist in the backend yet (no migration, no Go code), so this task list stops short of wiring the two together.

**Status (2026-08-15): built.** Migration `000038`, API layer, service logic, and RBAC wiring are all in place and compiling clean (`go build ./...`, `go vet ./...`, `gofmt` all pass). Drafted with deep-gemma (local Ollama model) per file, then reviewed/corrected against this codebase's actual conventions — the service-layer draft in particular needed real fixes (bogus imports, an undefined-variable typo, wrong exported field names, wrong `dbkit.Model(...).One()` call signature) before it compiled.

## Phase 1 — Database Migration

- [x] **`plant_payroll_currency_setting` table** — shipped as migration `000038`. Exact shape from the blueprint:
  - `id UUID PK`
  - `plant_id UUID NOT NULL REFERENCES plants(id)`
  - `tenant_id UUID NOT NULL REFERENCES tenants(id)` — RLS convention, every tenant-scoped table carries it directly (`backend/docs/MULTI_TENANCY.md`)
  - `primary_currency CHAR(3) NOT NULL` — ISO 4217, e.g. `USD`
  - `secondary_currency CHAR(3) NOT NULL` — ISO 4217, e.g. `KHR`
  - `exchange_rate NUMERIC(12,4) NOT NULL` — primary → secondary
  - `valid_from DATE NOT NULL`, `valid_to DATE` (nullable, NULL = current)
  - `change_reason VARCHAR(120)`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `created_by UUID REFERENCES users(id)`
  - Unique partial index `(plant_id) WHERE valid_to IS NULL` — one active row per plant, same constraint shape `tbl_employee_payment_setting`/`tbl_company_payment_setting` already use (§TBL_EMPLOYEE_PAYMENT_SETTING/§TBL_COMPANY_PAYMENT_SETTING, [db-blueprint/03-workforce.md](../db-blueprint/03-workforce.md)/[02-setting.md](../db-blueprint/02-setting.md))
  - Index `(plant_id, valid_from DESC)`
- [x] **RLS policy** — same `tenant_isolation` policy every other tenant-scoped table gets (`backend/docs/MULTI_TENANCY.md`), `ENABLE`+`FORCE ROW LEVEL SECURITY`.
- [x] **Validate `primary_currency != secondary_currency`** — both a DB `CHECK` constraint (`chk_plant_payroll_currency_setting_distinct_currencies`) and an API-layer check in `Put()` (fail fast with a 422 before hitting the DB).

## Phase 2 — API Layer

Effective-dated, same close-current-row/open-new-row pattern as `POSITION_HISTORY` (§POSITION_HISTORY, [db-blueprint/03-workforce.md](../db-blueprint/03-workforce.md)) — `internal/logic/workforce/effectivedating.go` and `position_compensation_payment.go` were the templates copied, keyed on `plant_id` instead of `employee_id`.

- [x] **`GET /plants/:id/payroll-currency`** — returns the current (`valid_to IS NULL`) row, or a "not yet configured" empty-shape response if none exists yet (no placeholder row forced into existence).
- [x] **`GET /plants/:id/payroll-currency/history`** — list past rows for that plant, `valid_from DESC`.
- [x] **`PUT /plants/:id/payroll-currency`** — closes the current row (`valid_to = new valid_from - 1`) and inserts a new one. Rejects a `valid_from` that isn't strictly after the current row's `valid_from` (409 conflict). `primary_currency`/`secondary_currency` validated as exactly 3 characters (`v:"required|length:3,3"`) — not validated against a fixed ISO 4217 list, matching `employees.currency`'s existing looseness.
- [x] **`DELETE` intentionally not offered** — same reasoning `TBL_COMPANY_PAYMENT_SETTING`/`TBL_EMPLOYEE_PAYMENT_SETTING` never expose a hard delete on an effective-dated row.

## Phase 3 — Open Items (flag, don't resolve here)

- [ ] **`PAY_RUNS` has no `plant_id` today** (confirmed against [db-blueprint/06-payroll.md](../db-blueprint/06-payroll.md) — not in its column list) and MOD-04 hasn't been built in the backend at all yet. This table is designed to eventually **seed** `pay_runs.exchange_rate` at run-creation time (the same one-time-copy relationship `TBL_COMPANY_PAYMENT_SETTING` has to `TBL_EMPLOYEE_PAYMENT_SETTING`), but that requires giving `PAY_RUNS` a `plant_id` first — out of scope here, flag for whoever scopes MOD-04's backend build.
- [ ] **`exchange_rate_for_salary_tax`/`exchange_rate_for_refund_plan`** (§PAY_RUNS) currently model *separate* rates from the general payroll rate (tax authorities publish their own official monthly rate). Decide, before wiring MOD-04, whether those should keep resolving independently or also default from this table — not decided here.
- [ ] **`employees.currency`** (§EMPLOYEES, [db-blueprint/03-workforce.md](../db-blueprint/03-workforce.md), default `USD`) is a free-standing per-employee field today, unrelated to this table. Decide whether it should be validated/defaulted against the employee's plant's `primary_currency` going forward — not decided or enforced here, would be a separate change to `EmployeePatchReq`/employee creation.

## RBAC

- [x] `internal/consts/roles.go` has no `FINANCE_DIRECTOR`/`CEO` role today — those only exist in the blueprint's aspirational MOD-04 `USERS.role` list, not in the actually-implemented closed role set (`HR_ADMIN`/`HR_OFFICER`/`PAYROLL_MANAGER`/`SUPERVISOR`/`PLANT_MANAGER`/`EMPLOYEE`/`SYSTEM_ADMIN`). Shipped using `RoleHRAdmin`/`RoleSystemAdmin`/`RolePayrollManager` for read+write — `PAYROLL_MANAGER` is the closest existing fit for finance-sensitive config. `PLANT_MANAGER` is read-only, scoped by the RBAC allow-list (route-level only — **not yet enforced to their own plant specifically**; `internal/middleware/plant_scope.go` exists in this codebase but wiring it into this read path wasn't done here, same gap as every other route in `rbac.go` that lists `PLANT_MANAGER`).

## Explicitly Not Building Here

- Any change to `PAY_RUNS`/MOD-04's payroll calc engine — that module doesn't exist in the backend yet; see Phase 3.
- Frontend UI — see [Plant_Payroll_Currency_frontend.md](Plant_Payroll_Currency_frontend.md).
- Live currency-rate lookup from an external FX API — this is manual entry only (`change_reason` example: "NBC monthly rate update"), same manual-config posture every other `*_SETTING` table in this blueprint takes (`SALARY_TAX_SETTING`, `CONTRACT_SEVERANCE_SETTING`, etc.).
