# Employee Pay Grade & Skill Bonus Compensation — Task & Micro-Task Plan

**Module:** MOD-01 HRM Workforce Management  
**Source Specification:** [`modules/MOD-01_HRM_Workforce.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-01_HRM_Workforce.md) §3.3, §3.4; [`db-blueprint/03-workforce.md`](file:///Users/humnary/project/erp/hrms/db-blueprint/03-workforce.md) §TBL_GRADE, §TBL_SKILL, §POSITION_HISTORY  
**Status:** Complete  
**Target Execution:** Granular Micro-Tasks for `deep-gemma`  

---

## 1. Overview & Objectives

In manufacturing environments, an employee's total basic monthly earnings consist of:
1. **Basic Monthly Wage** (`basic_wage_monthly`).
2. **Pay Grade Band** (`tbl_grade`: Level e.g. `L1`–`L5`, title, ranking weight `point`).
3. **Position Bonus** (`tbl_position.default_position_bonus`).
4. **Skill Bonus** (`tbl_skill.default_skill_bonus` & `tbl_employee_payment_setting.code = 'SKILL_BONUS'`).
5. **Overtime Calculation Base** (`overtime_basic_wage_monthly`).

This task upgrades the **Position & Compensation** system to allow HR administrators and supervisors to:
- Assign and upgrade **Pay Grades** with ranking weights and title aliases.
- Assign **Skills & Skill Bonuses** (auto-populated from the skill catalog with custom override).
- View a unified **Total Guaranteed Earnings** breakdown (Base Wage + Position Bonus + Skill Bonus).
- Track all pay grade promotions and skill bonus adjustments in effective-dated **Position & Compensation History**.

---

## 2. Architecture & Data Flow

```mermaid
graph TD
    A[Master Data Catalog] -->|Grades: L1..L5, Points| B[Pay Grade Selector]
    A -->|Skills: Default Skill Bonus| C[Skill Bonus Picker]
    
    B --> D[Position & Compensation Change Modal]
    C --> D
    
    D -->|POST /employees/:id/positions| E[Backend Effective Dating Engine]
    E -->|Write position_history| F[(PostgreSQL: position_history)]
    E -->|Sync denormalized grade_id, basic_wage| G[(PostgreSQL: employees)]
    E -->|Upsert SKILL_BONUS component| H[(PostgreSQL: tbl_employee_payment_setting)]
    
    F --> I[CompensationHistoryTab UI]
    G --> I
    H --> I
```

---

## 3. Granular Micro-Tasks for `deep-gemma`

### Micro-Task 1: Backend DTOs & Extended Position History Response
- **Target Files**:
  - `backend/api/v1/workforce/position_compensation.go`
  - `backend/api/v1/workforce/common.go`
  - `backend/internal/logic/workforce/refs.go`
- **Specification**:
  - In `PositionHistoryItem`, ensure `Grade` includes `{ id, name, other_name, point }` and add `SkillBonus float64` and `PositionBonus float64`.
  - In `PositionHistoryCreateReq`, add optional `SkillID string`, `SkillBonus *float64`, and `PositionBonus *float64`.
  - Ensure GoFrame validation tags match requirements (`date`, `required`, positive numbers).

---

### Micro-Task 2: Backend Logic & Effective Dating Service
- **Target Files**:
  - `backend/internal/logic/workforce/position_compensation_positions.go`
  - `backend/internal/logic/workforce/effectivedating.go`
- **Specification**:
  - In `ApplyPositionChange`:
    - Persist `grade_id`, `basic_wage_monthly`, `overtime_basic_wage_monthly`, and `position_id` to `position_history`.
    - Denormalize current `grade_id` and `position_id` onto `employees`.
    - If `SkillBonus` or `SkillID` is provided, automatically record or update the active `SKILL_BONUS` line in `tbl_employee_payment_setting` for the employee effective from `valid_from`.
  - Ensure all database queries run within `dbkit.Transaction(ctx, ...)`.

---

### Micro-Task 3: Frontend TypeScript Types & API Client
- **Target Files**:
  - `frontend/src/lib/api/types.ts`
  - `frontend/src/types/workforce.ts`
  - `frontend/src/lib/api/mappers.ts`
- **Specification**:
  - Update `PositionHistoryItemDTO` to include `grade?: RefDTO`, `skill?: RefDTO`, `skill_bonus?: number`, `position_bonus?: number`.
  - Update `CreatePositionChangeRequest` to accept `grade_id?: string`, `skill_id?: string`, `skill_bonus?: number`, `position_bonus?: number`.
  - Update `PositionHistoryRecord` and `mapPositionHistory` to expose `positionName`, `gradePoint`, `positionBonus`, and `skillBonus`.

---

### Micro-Task 4: Compensation Tab UI & Pay Grade / Skill Bonus Cards
- **Target Files**:
  - `frontend/src/components/workforce/tabs/CompensationHistoryTab.tsx`
- **Specification**:
  - **Pay Grade Overview Card**: Display active grade badge (`L3`), other name, and ranking points.
  - **Total Guaranteed Monthly Earnings Card**: Display base wage + position bonus + skill bonus $\rightarrow$ Total Monthly Base.
  - Fetch skills list using `fetchSkills()` from `masterData.ts` to allow selecting skills in dropdowns.

---

### Micro-Task 5: Enhanced Position & Compensation Change Modal
- **Target Files**:
  - `frontend/src/components/workforce/tabs/CompensationHistoryTab.tsx`
- **Specification**:
  - Pay Grade selector with live preview of grade rank/points.
  - Skill selector that auto-populates `default_skill_bonus` with manual override input.
  - Position selector that auto-populates `default_basic_wage_monthly` and `default_position_bonus`.
  - Real-time **Total Guaranteed Monthly Wage** calculator badge.
  - Reason selector (`PROMOTION`, `ANNUAL_MERIT`, `SKILL_UPGRADE`, `TRANSFER`).

---

### Micro-Task 6: Historical Timeline & Visual Polish
- **Target Files**:
  - `frontend/src/components/workforce/tabs/CompensationHistoryTab.tsx`
- **Specification**:
  - Update the Position & Compensation History table to display:
    - Position & Department.
    - Pay Grade badge with points.
    - Basic Wage + Skill Bonus + Position Bonus.
    - Effective Dates (`valid_from` to `valid_to` or `Current`).
    - Change Reason badge.
  - Full Tailwind dark mode and theme accent color integration.

---

## 4. Implementation Checklist

- [x] **Micro-Task 1**: Update backend API DTOs in `position_compensation.go`, `common.go`, and `refs.go`.
- [x] **Micro-Task 2**: Update backend effective dating service in `position_compensation_positions.go` & `effectivedating.go`.
- [x] **Micro-Task 3**: Update frontend TypeScript types and mappers in `types.ts`, `workforce.ts`, and `mappers.ts`.
- [x] **Micro-Task 4**: Add Pay Grade & Total Guaranteed Earnings cards in `CompensationHistoryTab.tsx`.
- [x] **Micro-Task 5**: Build enhanced Pay Grade + Skill Bonus change modal in `CompensationHistoryTab.tsx`.
- [x] **Micro-Task 6**: Update history timeline, test Go backend and React frontend with 100% build pass.
