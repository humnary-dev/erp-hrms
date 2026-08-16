# Raw `SNAKE_CASE`/`_` Text Leaking Into UI — Deep-Gemma Micro Task Breakdown

Micro-task breakdown for `deep-gemma` execution & verification. Root cause confirmed across **9 files, 15 call sites** — this is one repeated pattern, not a single-screen issue. Broken into **one micro-task per site** (not grouped by file) so each is a single, atomic, independently-verifiable edit `deep-gemma` can pick off one at a time.

**Root cause:** this codebase already has a `formatLabel()` helper (`frontend/src/lib/formatters.tsx:10`) that turns a raw backend enum/const/code string into a human label — `formatLabel("COST_CENTERS")` → `"Cost Centers"`, `formatLabel("SYSTEM_ADMIN")` → `"System Admin"`. It's applied consistently in some places (e.g. the generic catalog table in `core-shared/page.tsx`) but was skipped at 15 other call sites, so the user sees the raw backend-shaped string verbatim in badges, buttons, dropdown options, and detail rows instead of a readable label. A couple of sites are hardcoded string literals that were typed with an underscore in the first place rather than a formatting gap.

**Fix approach:** wrap every raw enum/code/field-name value in `formatLabel(...)` at render time, and rewrite the handful of literal strings that were hand-typed with underscores. Do not reformat at the data layer (DTOs/types stay backend-shaped) — only the render call site changes, same pattern the codebase already uses everywhere `formatLabel` is applied today.

**Execution note for each task below:** after editing, run `npx tsc --noEmit` scoped to the touched file (or the full project check) before moving to the next task — don't batch all 15 edits and typecheck once at the end; each task is meant to land and verify independently.

---

## Task 1: `core-shared/page.tsx:641` — entity card badge
- [x] **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`, line 641
- [x] **Before**: `{entity.code}` → renders e.g. `COST_CENTERS`
- [x] **After**: `{formatLabel(entity.code)}` (`formatLabel` already imported in this file)
- [x] **Status**: DONE.

---

## Task 2: `core-shared/page.tsx:724` — modal header badge
- [x] **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`, line 724
- [x] **Before**: `({activeModalEntity.code})` → renders e.g. `(COST_CENTERS)`
- [x] **After**: `({formatLabel(activeModalEntity.code)})`
- [x] **Status**: DONE.

---

## Task 3: `core-shared/page.tsx:753` — "Add New" button text
- [x] **File**: `frontend/src/app/(dashboard)/core-shared/page.tsx`, line 753
- [x] **Before**: `Add New {activeModalEntity.code}` → renders e.g. `Add New COST_CENTERS`
- [x] **After**: `Add New {formatLabel(activeModalEntity.code)}`
- [x] **Status**: DONE.

---

## Task 4: `CoreEntityFormModal.tsx:114` — modal header badge
- [x] **File**: `frontend/src/components/admin/CoreEntityFormModal.tsx`, line 114
- [x] **Before**: `({entityCode})` → renders e.g. `(DEPARTMENT_SHIFTS)`
- [x] **After**: `({formatLabel(entityCode)})` (`formatLabel` already imported in this file)
- [x] **Status**: DONE.

---

## Task 5: `PaymentSettingsModal.tsx:135` — `calc_type` value
- [x] **File**: `frontend/src/components/workforce/settings/PaymentSettingsModal.tsx`, line 135
- [x] **Before**: `{item.calc_type} {item.formula_version ...}` → renders e.g. `FIXED_AMOUNT`
- [x] **After**: `{formatLabel(item.calc_type)} {item.formula_version ...}` — add `import { formatLabel } from "@/lib/formatters";` (not currently imported in this file; check first, this file may pick up the import from Task 6 if done first).
- [x] **Status**: DONE.

---

## Task 6: `PaymentSettingsModal.tsx:208-210` — hardcoded `<option>` literals
- [x] **File**: `frontend/src/components/workforce/settings/PaymentSettingsModal.tsx`, lines 208-210
- [x] **Before**: `<option value="PAYROLL_MANAGER">PAYROLL_MANAGER (Payroll Manager)</option>` and the two `HR_ADMIN`/`SYSTEM_ADMIN` siblings — renders raw-code-prefixed text
- [x] **After**: `<option value="PAYROLL_MANAGER">Payroll Manager</option>`, `<option value="HR_ADMIN">HR Administrator</option>`, `<option value="SYSTEM_ADMIN">System Admin (Current User)</option>` — drop the redundant raw-code prefix, keep the `value` attributes unchanged.
- [x] **Status**: DONE.

---

## Task 7: `DisciplinaryRecordsTab.tsx:118` — `rec.type`
- [x] **File**: `frontend/src/components/workforce/tabs/DisciplinaryRecordsTab.tsx`, line 118
- [x] **Before**: `{rec.type}` → renders e.g. `SHOW_CAUSE_NOTICE`
- [x] **After**: `{formatLabel(rec.type)}` — add `import { formatLabel } from "@/lib/formatters";` if not already present.
- [x] **Status**: DONE.

---

## Task 8: `DisciplinaryRecordsTab.tsx:136` — `rec.status`
- [x] **File**: `frontend/src/components/workforce/tabs/DisciplinaryRecordsTab.tsx`, line 136
- [x] **Before**: `STATUS: {rec.status}` → renders e.g. `STATUS: UNDER_INVESTIGATION`
- [x] **After**: `STATUS: {formatLabel(rec.status)}`
- [x] **Status**: DONE.

---

## Task 9: `DisciplinaryRecordsTab.tsx:131` — hardcoded literal
- [x] **File**: `frontend/src/components/workforce/tabs/DisciplinaryRecordsTab.tsx`, line 131
- [x] **Before**: `...attaching a signed DISCIPLINARY_SCAN document.`
- [x] **After**: `...attaching a signed disciplinary scan document.` — plain text rewrite, no `formatLabel` needed (this was hand-typed, not a rendered variable).
- [x] **Status**: DONE.

---

## Task 10: `CodeHistoryPanel.tsx:52` — `item.changeReason`
- [x] **File**: `frontend/src/components/workforce/CodeHistoryPanel.tsx`, line 52
- [x] **Before**: `{item.changeReason}` → renders e.g. `INITIAL_ASSIGN`
- [x] **After**: `{formatLabel(item.changeReason)}` — keep the raw `item.changeReason` value used in the line-37 equality check untouched; only wrap at this render call site.
- [x] **Status**: DONE.

---

## Task 11: `AuditLogDrawer.tsx:80` — `log.fieldName`
- [x] **File**: `frontend/src/components/workforce/AuditLogDrawer.tsx`, line 80
- [x] **Before**: `field: {log.fieldName}` → renders e.g. `field: national_id`
- [x] **After**: `field: {formatLabel(log.fieldName)}`
- [x] **Status**: DONE.

---

## Task 12: `AuditLogDrawer.tsx:78` — `ACTION_LABELS` fallback
- [x] **File**: `frontend/src/components/workforce/AuditLogDrawer.tsx`, line 78
- [x] **Before**: `{ACTION_LABELS[log.action] ?? log.action}` → any action code missing from the hardcoded map leaks raw, e.g. an unlisted code shows verbatim
- [x] **After**: `{ACTION_LABELS[log.action] ?? formatLabel(log.action)}`
- [x] **Status**: DONE.

---

## Task 13: `PersonalPiiTab.tsx:467` — `employee.biometricMethod`
- [x] **File**: `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx`, line 467
- [x] **Before**: `` `Method: ${employee.biometricMethod}` `` → renders e.g. `Method: FINGERPRINT_CARD`
- [x] **After**: `` `Method: ${formatLabel(employee.biometricMethod)}` ``
- [x] **Status**: DONE.

---

## Task 14: `Header.tsx:100` — dev role selector
- [x] **File**: `frontend/src/components/layout/Header.tsx`, line 100
- [x] **Before**: `{r.label} ({r.value})` → renders e.g. `System Admin (SYSTEM_ADMIN)`
- [x] **After**: `{r.label} ({formatLabel(r.value)})` — `r.label` is already human-readable (`ALL_ROLES` in `lib/rbac.ts`); only `r.value` needs wrapping.
- [x] **Status**: DONE.

---

## Task 15: `RolePermissionsMatrix.tsx:173` — `{role}` with CSS band-aid
- [x] **File**: `frontend/src/components/admin/RolePermissionsMatrix.tsx`, line 173
- [x] **Before**: `<div className="... lowercase">{role}</div>` → renders `system_admin` (CSS-lowercased raw code, not an actual label)
- [x] **After**: `<div className="...">{formatLabel(role)}</div>` — drop the `lowercase` class, it's no longer needed once the real label is rendered.
- [x] **Status**: DONE.

---

## Task 16: Verification
- [x] **Frontend TypeScript Compiler**: `npx tsc --noEmit` (expect 0 errors).
- [x] **Frontend ESLint Check**: `npm run lint` (expect 0 errors).
- [x] **Manual check**: visit Core-Shared Master Hub, Payment Settings, an employee's Disciplinary Records tab, Code History panel, Audit Log drawer, Personal/PII tab (biometric method), the header's dev role selector, and the Role Permissions Matrix — confirm no visible button/label/badge/option text contains a raw `_` anywhere.
- [x] **Grep re-check**: re-run the same underscore-in-rendered-text sweep this task was generated from and confirm all 15 listed sites are clear (new unrelated hits found later are fine — file a fresh task rather than scope-creeping this one).
- [x] **Status**: DONE.
