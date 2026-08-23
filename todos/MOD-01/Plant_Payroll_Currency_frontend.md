# Plant Payroll Currency (Primary/Secondary + Exchange Rate) — Frontend Task List

**Source of truth:** [db-blueprint/01-core-shared.md](../db-blueprint/01-core-shared.md) §PLANT_PAYROLL_CURRENCY_SETTING.
**Depends on:** [todos/Plant_Payroll_Currency_backend.md](Plant_Payroll_Currency_backend.md) — built.
**Builds on:** [src/components/core-shared/PlantDetailPage.tsx](../frontend/src/components/core-shared/PlantDetailPage.tsx), the header + tabs page from [Plant_Detail_Redesign_frontend.md](Plant_Detail_Redesign_frontend.md) — today it has `activeTab: "company" | "settings"` (`PlantDetailPage.tsx:53`). This task adds a third tab rather than a new page.

**Status (2026-08-15): built.** Verified with `tsc --noEmit`, `eslint`, `next build`, and a real headless-browser pass (dev server + Playwright) clicking through all three states (summary / edit / history) — screenshots matched, no console errors. Drafted with deep-gemma for the tab JSX specifically (the api client and mock handlers were written directly, see note below), then integrated and lightly corrected (missing icon imports, number formatting).

**Corrections to this plan, discovered while building:**
- **No `types.ts`/`mappers.ts`/`queryKeys.ts` involvement** — checking the actual `plants.ts` file first showed it's self-contained (DTOs defined inline, no react-query/mappers usage at all for plants, unlike `employees.ts`). The plan below assumed the `employees.ts` convention; the real convention for this file is simpler. All new DTOs and functions were added directly to `plants.ts`.
- **`PlantDetailPage.tsx` has no `canEdit`/RBAC gate today** — Phase 3 below assumed one existed to "match." It doesn't; `isEditMode` is an unconditional toggle for every role. The new tab was built consistent with that (no gating), and this gap is flagged, not fixed, here.

## Phase 1 — API Client Layer (`src/lib/api/`)

- [x] **`plants.ts`** — added `PlantPayrollCurrencyDTO`, `PlantPayrollCurrencyHistoryItemDTO`, `PlantPayrollCurrencyPutPayload`, and `fetchPlantPayrollCurrency(id)` / `fetchPlantPayrollCurrencyHistory(id)` / `updatePlantPayrollCurrency(id, data)`, matching the file's actual self-contained style (see correction above).
- [x] **Mock layer** (`src/mocks/handlers.ts`) — `GET/PUT /plants/:id/payroll-currency` + `GET /plants/:id/payroll-currency/history`, seeded with `USD`/`KHR` at 4,100 plus one prior history row, so the tab has real data to render before the backend is wired up end-to-end.

## Phase 2 — "Payroll Currency" Tab

- [x] **Third tab added** to `PlantDetailPage.tsx`'s tab strip (`activeTab: "company" | "settings" | "currency"`, Coins icon, same horizontal border-bottom pattern as the existing two).
- [x] **Read-only view**: primary currency, secondary currency, exchange rate (formatted "1 USD = 4,100.00 KHR"), and effective-since date.
- [x] **Edit mode — built with its own local state, not the page's shared `isEditMode`/`handleSave`**: saving here creates a new effective-dated history row via `PUT` (a distinct write with its own conflict semantics — see backend's 409 on an overlapping `valid_from`), not a simple field update, so folding it into the page-wide save would have silently changed what "Cancel" and "Save Changes" mean on the other two tabs. Own state: `currencyEditMode`, `currencyForm`, `currencySaving`, `currencyError`. Two `<select>` inputs from a shared `CURRENCY_CODES` const, client-side check that primary ≠ secondary before submit, numeric rate input, date input, `change_reason` text field.
- [x] **History view**: toggleable table (`showCurrencyHistory`) with Effective From/To, Primary, Secondary, Rate, Reason columns, "Current" shown for the open row, "No history yet." empty state.
- [x] **Empty-state handling**: no configured row renders a "No payroll currency configured for this plant yet." prompt with a "Set Up Payroll Currency" button, not an error.

## Phase 3 — RBAC Gating

**Not built** — `PlantDetailPage.tsx` has no RBAC/`canEdit` gate anywhere today (see correction above), so this tab was left consistent with that rather than inventing a one-off gate just for it. If/when the page gets a real gate, apply it here too:
- [ ] `HR_ADMIN`/`SYSTEM_ADMIN`/`PAYROLL_MANAGER` — read+write (`FINANCE_DIRECTOR` isn't one of this codebase's actual roles — see `Plant_Payroll_Currency_backend.md`'s RBAC note; `PAYROLL_MANAGER` is the closest existing fit).
- [ ] `PLANT_MANAGER` and all other roles — read-only (no Edit action visible on this tab).

## Explicitly Not Building Here

- Any payroll-run screen consuming this rate (e.g. auto-filling a pay run's exchange rate) — MOD-04's payroll UI doesn't exist yet and the backend task list explicitly leaves that wiring as an open item.
- A tenant-wide currency settings screen — this is per-plant only, matching the backend model; no tenant-level default/fallback UI is scoped here.
