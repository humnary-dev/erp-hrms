# Employee List (Workforce Registry) — HR Column Customization & Data Fields Specification

## Overview & Background
HR and Payroll administrators need a high-density, customizable Employee List table to view and export complete workforce data. The existing table contains 7 default columns (`empCode`, `lastName`, `position`, `status`, `deptName`, `shiftGroup`, `grade`).

This specification details the comprehensive expansion of available and customizable table columns for HR users across four major categories:
1. **Identity & Demographic Fields:** HR User/Created By, Employee Card No, Badge No, Full Name (EN), Other/Khmer Name, Gender, Age, Province/State, Date of Joined.
2. **Organization & Placement Fields:** Department, Production Line, Job Title / Position, Cost Center.
3. **Compensation & Basic Pay Fields:** Basic Wage, Overtime Basic Wage.
4. **Plant Payment Settings & Allowance Bonuses (Conditional):** Position Bonus, Skill Bonus, Performance Bonus, Transportation Allowance, Attendance Allowance, Seniority Bonus.

---

## Detailed Data Field Matrix

| Field Key | Column Label (Bilingual) | Category | DB Source / Derivation | Lister Whitelist Field | Status / Dependency |
|---|---|---|---|---|---|
| `hrUser` | HR User / Created By (អ្នកបង្កើត) | Identity & General (`core`) | `employees.created_by` → `users.email` / `users.name` | `created_by` | Ready to wire |
| `empCode` | Employee ID / Card No (ID បុគ្គលិក) | Identity & General (`core`) | `employees.emp_code` | `emp_code` | Existing |
| `badgeNo` | Badge No (លេខកាតសម្គាល់) | Identity & General (`core`) | `employees.badge_no` | `badge_no` | Wire to Lister |
| `lastName` | Full Name [EN] (ឈ្មោះបុគ្គលិក) | Identity & General (`core`) | `employees.full_name` | `full_name` | Existing |
| `preferredName` | Other / Khmer Name (ឈ្មោះខ្មែរ) | Identity & General (`core`) | `employees.preferred_name` | `preferred_name` | Wire to Lister |
| `gender` | Gender (ភេទ) | Identity & General (`core`) | `employees.gender` | `gender` | Wire to Lister |
| `age` | Age (អាយុ) | Identity & General (`core`) | `employees.date_of_birth` (derived) | `date_of_birth` | Wire to Lister |
| `state` | Province / State (ខេត្ត/រាជធានី) | Identity & General (`core`) | `employees.state` / `employees.city` | `state`, `city` | Wire to Lister |
| `joinDate` | Date of Joined (ថ្ងៃចូលបម្រើការងារ) | Identity & General (`core`) | `employees.join_date` | `join_date` | Wire to Lister |
| `deptName` | Department (ផ្នែក) | Organization & Placement (`org`) | `departments.name`, `code` | `department_id` | Existing |
| `lineName` | Production Line (ខ្សែសង្វាក់ផលិតកម្ម) | Organization & Placement (`org`) | `production_lines.name`, `code` | `line_id` | Wire split column |
| `position` | Job Title / Position (មុខតំណែង) | Organization & Placement (`org`) | `tbl_position.name` | `position_id` | Existing |
| `costCenter` | Cost Center (មជ្ឈមណ្ឌលចំណាយ) | Organization & Placement (`org`) | `cost_centers.code`, `cost_centers.name` | `department_id` → `cost_centers` | Wire Ref lookup |
| `basicWage` | Basic Wage (ប្រាក់ឈ្នួលគោល) | Compensation & Wage (`employment`) | `employees.basic_wage_monthly` | `basic_wage_monthly` | Wire to Lister |
| `overtimeWage`| Overtime Basic Wage (ប្រាក់ឈ្នួលបន្ថែមម៉ោង) | Compensation & Wage (`employment`) | `employees.overtime_basic_wage_monthly` | `overtime_basic_wage_monthly` | Wire to Lister |
| `positionBonus`| Position Bonus (ប្រាក់ឧបត្ថម្ភមុខតំណែង) | Allowances & Bonuses (`allowance`) | `tbl_employee_payment_setting` / Plant Policy | `id` → payment settings | Conditioned on Plant Payment Setting |
| `skillBonus` | Skill Bonus (ប្រាក់ជំនាញ) | Allowances & Bonuses (`allowance`) | `tbl_employee_payment_setting` / Plant Policy | `id` → payment settings | Conditioned on Plant Payment Setting |
| `performanceBonus` | Performance Bonus (ប្រាក់លើកទឹកចិត្ត) | Allowances & Bonuses (`allowance`) | `tbl_employee_payment_setting` / Plant Policy | `id` → payment settings | Conditioned on Plant Payment Setting |
| `transpAllowance` | Transportation Allowance (ថ្លៃធ្វើដំណើរ) | Allowances & Bonuses (`allowance`) | `plant_transportation_allowance_setting` | `plant_id` → transp allowance | Conditioned on Plant Payment Setting |
| `attendAllowance` | Attendance Allowance (ប្រាក់រង្វាន់វត្តមាន) | Allowances & Bonuses (`allowance`) | `tbl_employee_payment_setting` / Plant Policy | `id` → payment settings | Conditioned on Plant Payment Setting |
| `seniorityBonus` | Seniority Bonus (ប្រាក់អតីតភាពការងារ) | Allowances & Bonuses (`allowance`) | `seniority_bonus_setting` (NBC Currency tier) | `id` → seniority policy | Conditioned on Plant Payment Setting |

---

## Architectural Changes & Data Flow

```mermaid
flowchart TD
    A[WorkforceTable / UI] -->|1. Request columns via useEmployeesQuery| B[apiFetch GET /api/v1/workforce/employees]
    B -->|2. Query params fields=id,emp_code,badge_no,gender,...| C[GoFrame API Layer: EmployeeListReq]
    C -->|3. Lister Projection whitelist validation| D[employee_registry_service.go: List]
    D -->|4. Batch Ref Lookups| E[employee_registry_mapping.go: loadEmployeeRefs]
    E -->|Lookup departments, lines, cost_centers, users| F[(PostgreSQL: DB)]
    F -->|Return Employee Rows & Refs| E
    E -->|Assemble DTOs| G[EmployeeListItem Response]
    G -->|Return Paginated Response| A
    A -->|5. Column Customizer Modal| H[TableColumnCustomizerModal: Persist in user_table_settings]
```

---

## Micro-Task Breakdown

The implementation is broken down into 5 self-contained, reviewable micro-tasks:

1. [EL-HR-01 — Backend DTO & Lister Whitelist Expansion](micro/EL-HR-01_Backend_DTO_Lister_Fields.md)
   - Add new fields to `EmployeeListItem` struct in `backend/api/v1/workforce/employees.go`.
   - Update `employeeListFields` whitelist in `backend/internal/logic/workforce/employee_registry_service.go`.
   - Add ref lookups and mappings in `backend/internal/logic/workforce/employee_registry_mapping.go`.

2. [EL-HR-02 — Frontend Types & DTO Mappers](micro/EL-HR-02_Frontend_Types_DTO_Mappers.md)
   - Update `EmployeeListItemDTO` in `frontend/src/lib/api/types.ts`.
   - Update `Employee` type in `frontend/src/types/workforce.ts`.
   - Update `mapEmployeeListItem` in `frontend/src/lib/api/mappers.ts`.

3. [EL-HR-03 — Frontend Column Customizer Options](micro/EL-HR-03_Frontend_Column_Customizer_Options.md)
   - Add new column definitions to `WORKFORCE_COLUMN_OPTIONS` in `frontend/src/components/workforce/WorkforceTable.tsx`.
   - Expand `CATEGORY_LABELS` in `frontend/src/components/workforce/TableColumnCustomizerModal.tsx` to include `allowance`.

4. [EL-HR-04 — Frontend Workforce Table Column Definitions & Formatting](micro/EL-HR-04_Frontend_WorkforceTable_Columns_Rendering.md)
   - Implement TanStack Table column definitions and cell renderers in `frontend/src/components/workforce/WorkforceTable.tsx`.
   - Update `visibleFieldsParam` projection mapping.

5. [EL-HR-05 — Plant Payment Settings & Allowances Integration Blueprint](micro/EL-HR-05_Plant_Payment_Setting_Allowances_Integration.md)
   - Integrate Plant payment setting allowance bonuses (Position, Skill, Performance, Transportation, Attendance, Seniority).
   - Define conditional column activation when Plant payment settings are active.

---

## Empirical Verification Plan

1. **Backend Tests:**
   - Run `cd backend && go test -v ./...`
   - Test `GET /api/v1/workforce/employees?fields=...` with newly exposed field projections.
2. **Frontend Typechecks & Lints:**
   - Run `cd frontend && npx tsc --noEmit`
   - Run `cd frontend && npm run lint`
3. **End-to-End Visual Verification:**
   - Open `/workforce/employees`
   - Click column customizer icon on the table header.
   - Toggle on new columns (Badge No, Gender, Age, Province, Join Date, Basic Wage, Overtime Wage, Cost Center, HR User).
   - Verify table column rendering, sorting, formatting, and persistence across page reloads.
