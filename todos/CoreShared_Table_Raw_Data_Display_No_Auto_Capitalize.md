# Core-Shared Catalog Table: Stop Auto-Capitalizing Real Data Values

Design spec for fixing a display bug in `frontend/src/app/(dashboard)/core-shared/page.tsx`'s master
data catalog modal: genuine data fields (`code`, `name`, `other_name`, tag examples, etc.) are being
silently re-cased through `formatLabel()` before rendering, so what the user sees does not match what
is actually stored — e.g. a production line code stored as `SEW-LINE-01` renders as `Sew-Line-01`.

---

## 1. Root Cause

`formatLabel()` (`frontend/src/lib/formatters.tsx:10-23`) has exactly one legitimate job: turning a
**backend enum/identifier constant** — `SNAKE_CASE` or `SCREAMING_SNAKE_CASE`, e.g. `SYSTEM_ADMIN`,
`UNDER_INVESTIGATION`, a DB field name like `department_id` — into a human label (`"System Admin"`).
This is exactly the pattern `.agents/rules/no_raw_enum_text_in_ui.md` requires for genuine enum
values, and most call sites in the codebase use it correctly (`role`, `status`, `changeReason`,
`calc_type`, `maritalStatus`, `contractType`, `biometricMethod`, entity type codes like
`PRODUCTION_LINES`).

The bug: three call sites in `core-shared/page.tsx` passed **actual free-text data** — not enum
constants — through the same function, which did `.toLowerCase()` then title-cases every word:

1. **`page.tsx:844`** — `{formatLabel(tag)}` in the entity catalog card's example-tag chips.
2. **`page.tsx:1071`** — inside the generic table's per-cell renderer, `code` was grouped in with
   enum fields (`k === "role" || k === "status" || k === "code" || k === "is_active"`) calling
   `formatLabel`.
3. **`page.tsx:1080`** — the fallback `else` branch called `formatLabel(String(val ?? ""))` on all
   other data columns (`name`, `other_name`, `ip`, `section`, etc.).

---

## 2. Requirements

1. **Data fields render verbatim** — `code`, `name`, `other_name`, and any other free-text/data
   column must display exactly the string the API/mock data returned (trimmed of surrounding
   whitespace at most), with zero case transformation.
2. **Enum-shaped fields keep using `formatLabel`** — `role`, `status`, `is_active`, and any future
   genuinely-enum column continue to go through it.
3. **`code` must be visually distinguishable from prose data** — rendered in a `font-mono` badge.
4. Tag chips render their example strings as-is.

---

## 3. Micro-Task Breakdown

- [x] **Task 3.1**: `page.tsx` tag chips — changed `{formatLabel(tag)}` to `{tag}`.
  - **Status**: DONE.
- [x] **Task 3.2**: `page.tsx` generic table cells — split `k === "code"` to render `{String(val)}` directly in a font-mono badge without `formatLabel`, while keeping `role`, `status`, and `is_active` routed through `formatLabel`.
  - **Status**: DONE.
- [x] **Task 3.3**: `page.tsx` fallback branch — changed from `formatLabel(String(val ?? ""))` to `String(val ?? "—")`.
  - **Status**: DONE.
- [x] **Task 3.4**: Re-checked `plant_id`/`department_id` branches — verified they render display names without `formatLabel`.
  - **Status**: DONE.

---

## 4. Verification

- [x] `npx tsc --noEmit` (**0 errors**).
- [x] `npm run lint` (**0 errors**).
- [x] Verified `code` badges (`SEW-LINE-01`, `CUT-BAY-A`, `PP1`, etc.) render raw verbatim codes in font-mono.
- [x] Verified tag chips render example codes unmodified.
- [x] Verified `role`/`status`/`is_active` cells continue to display humanized labels (`Active`, `System Admin`, etc.).
