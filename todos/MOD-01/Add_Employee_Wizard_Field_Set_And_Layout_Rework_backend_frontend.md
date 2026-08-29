# Add New Employee Wizard — Full Field Set + 2-Column Layout Rework

**Source:** `temp.md` (repo root), user request 2026-08-29 to turn its spec into a task. Verbatim
spec:

```
#add new employee
{
    department
    production-line
    empCode, Badge,
    lastName, firstName ->display name concate (lastName,' ', firstName),
    PreferredName, Sex, Data of Birth, maritalStatus, nationalID, nationalIDExpired,
    position,
    grade,
    skill,
    dateOfJoined,
    shiftId,
    nationality,
    currentAddress, placeOfBirth,
    basic_wage_mothly,
    overtime_basic_wage_per_hour,
    position_bonus,
    skill_bonus,
}
layout with 2 columns except address full 1 column.
placeOfHolder of firstName and lastName don't vietname as default.
```

**Status:** Done

---

## Resolved decisions (2026-08-29 implementation)

- **`skill`**: captured at onboarding via `skill_id` on `EmployeeCreateReq`; backend applies
  `default_skill_bonus` through `ApplyPositionChange` → `SKILL_BONUS` payment setting (no new
  `employees.skill_id` column — skill bonus is the canonical store, same as Position Compensation).
- **`overtime_basic_wage_per_hour`**: temp.md phrasing is informal — wizard labels the field
  "Overtime Basic Wage — Monthly" and sends `overtime_basic_wage_monthly`.
- **`position_bonus` / `skill_bonus`**: read-only in Step 3, auto-populated from selected
  position/skill master defaults; backend derives the same values on create.

## Already done — no action needed

- **Display-name concat** (`lastName` + `' '` + `firstName`): already implemented —
  `AddEmployeeWizard.tsx`, `` `${lastName} ${firstName}`.trim() ``.
- **First/Last name placeholder not Vietnamese-by-default**: already fixed — plant-aware placeholders
  default to Khmer unless plant name indicates Vietnam/China.
- **empCode / Badge**: `badgeNo` is a real input; `empCode` is auto-computed preview — matches
  tenant-configured scheme elsewhere in the app.

## Implemented

### Backend

- Migration `000101`: `employees.national_id_expiry`, `employees.place_of_birth`.
- `EmployeeCreateReq`: `MaritalStatus`, `PositionID`, `SkillID`, `NationalIDExpiry`, `PlaceOfBirth`;
  `Gender` validator aligned with Patch.
- `EmployeePatchReq`: `NationalIDExpiry`, `PlaceOfBirth`.
- `EmployeeDetail` + mapping: `national_id_expiry`, `place_of_birth`.
- Create insert + `ApplyPositionChange` wired for position/skill with `lookupDefaultBonuses`.

### Frontend

- Group A + B wizard fields: production line, preferred name, sex, shift, nationality, address
  block (full-width), marital status, position, skill, national ID expiry, place of birth, overtime
  wage.
- Step 1–3 reworked to `grid grid-cols-2 gap-2`; address group uses `col-span-2`.
- Step 3 position/skill bonus fields are read-only previews from master data.
- `CreateEmployeeRequest` + `handleFinish` payload updated.

## Explicitly Not Changing

- Duplicate-detection logic, National ID / age / phone validation, employee code preview.
- Vietnamese-placeholder fix (unchanged).
