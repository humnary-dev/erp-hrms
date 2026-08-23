# MOD-02 · Roster & Shift Management — Master Plan & Task Index

**Module ID:** MOD-02  
**Module Name:** Roster & Shift Management  
**Source Specification:** [`modules/MOD-02_Roster_Shift.md`](file:///Users/humnary/project/erp/hrms/modules/MOD-02_Roster_Shift.md)  
**Status:** Blueprint & Architecture Ready  
**Depends on:** MOD-01 (Workforce Registry — employee master, shift assignment, `tbl_shift`, `tbl_department`)  
**Consumed by:** MOD-03 (Time & Attendance), MOD-04 (Payroll), MOD-06 (Analytics)  

---

## 1. Module Architecture Overview

MOD-02 manages the planned day-by-day and week-by-week shift schedule for every factory employee, ensuring compliance with manufacturing shift rotations, collective bargaining agreement (CBA / PKB) constraints, and labor law regulations.

```mermaid
graph TD
    A[MOD-01 Employee Registry & Shift Master] --> B[MOD-02 Roster & Shift Engine]
    B --> C[CBA Constraint Engine: 5 Rules]
    B --> D[Shift Types & Segments Catalog]
    B --> E[Holiday Calendar & Swaps]
    B --> F[Shift Swap & OT Authorization]
    B --> G[Roster Publishing Workflow]
    G -->|ROSTER_PUBLISHED| H[MOD-03 Time & Attendance]
    F -->|OT_AUTHORIZED| I[MOD-04 Payroll Lembur]
    B --> J[Conflict & Gap Detection]
```

---

## 2. Task Index & Implementation Breakdown

| File | Domain | Description | Status |
|---|---|---|---|
| [`01_Schema_and_Migrations_backend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/01_Schema_and_Migrations_backend.md) | Backend DB | PostgreSQL tables (`shift_types`, `roster_entries`, `shift_swap_requests`, `holiday_calendar`, `holiday_swaps`), RLS policies, and `ot_usage_summary` materialized view. | Complete |
| [`02_CBA_Constraint_Engine_and_Roster_Logic_backend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/02_CBA_Constraint_Engine_and_Roster_Logic_backend.md) | Backend Logic | CBA rule engine (5 rules), Roster grid generation, auto-jump policy, publishing lifecycle, and conflict detection. | Complete |
| [`03_OT_Authorization_and_Shift_Swap_Workflow_backend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/03_OT_Authorization_and_Shift_Swap_Workflow_backend.md) | Backend API | OT authorization queue, peer-to-peer shift swaps, holiday substitution swaps, and outbox event publishers. | Complete |
| [`04_Roster_Grid_and_Weekly_Planner_frontend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/04_Roster_Grid_and_Weekly_Planner_frontend.md) | Frontend UI | **Micro-Tasks for deep-gemma**: Interactive weekly roster matrix, cell shift editor popover, department/plant filters, and export tools. | Complete |
| [`05_Shift_Assignment_and_Bulk_Wizard_frontend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/05_Shift_Assignment_and_Bulk_Wizard_frontend.md) | Frontend UI | **Micro-Tasks for deep-gemma**: Single-employee assignment modal, live client-side CBA rule checker, and multi-employee bulk assignment wizard. | Complete |
| [`06_OT_Authorization_and_Shift_Swap_Queues_frontend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/06_OT_Authorization_and_Shift_Swap_Queues_frontend.md) | Frontend UI | **Micro-Tasks for deep-gemma**: OT approval queue, shift swap request & supervisor approval interface, and holiday swap manager. | Complete |
| [`07_Conflict_Report_and_Shift_Config_frontend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/07_Conflict_Report_and_Shift_Config_frontend.md) | Frontend UI | **Micro-Tasks for deep-gemma**: Roster conflict & understaffing report with 1-click resolvers, shift type segment configurator, and holiday calendar editor. | Complete |
| [`08_Frontend_Design_System_Alignment_frontend.md`](file:///Users/humnary/project/erp/hrms/todos/MOD-02/08_Frontend_Design_System_Alignment_frontend.md) | Frontend UI | **Micro-Tasks for deep-gemma**: Restyle Tasks 04–07's screens onto MOD-01's design system (`theme.ts`, `SearchableSelect`, `ConfirmDialog`, header-card+tabs shell) — no behavior/API changes. | Not Started |

---

## 3. Strict Development Guidelines

1. **State Separation**: Server state strictly in React Query hooks (`src/hooks/useRoster.ts`, `src/hooks/useShiftTypes.ts`); client UI state (view mode, active filters, selected grid cells) in Zustand or local state.
2. **CBA Validation**: Runs strictly on the server during API calls, with client-side optimistic pre-checking in wizards to provide instant UI feedback.
3. **Multi-Tenancy & RLS**: All tables enforce `tenant_id` with Postgres Row-Level Security (`app.current_tenant`).
4. **Trilingual Labels**: All shift codes, holiday names, and conflict messages must include English, Khmer (KH), and Chinese (ZH) localization tokens.
