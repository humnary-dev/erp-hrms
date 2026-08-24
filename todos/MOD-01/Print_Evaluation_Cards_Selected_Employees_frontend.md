# Print Evaluation Cards — List by Selected Employees with Page Breaks

**Source:** User request, 2026-08-24. User requested: 'create task "print evaluation card" button, please list by selected employee, right now it only first employee card. The task store todos folder.'

**Status:** Open — not started. Task/spec only; no implementation yet. (Under AGENTS.md Rule 7, this task is created for user review first before execution.)

---

## Ask

Currently, clicking the "Print Evaluation Cards" button on the Contract Evaluation Board opens a preview modal displaying a single hardcoded mock evaluation card (for "Sokha Chan"). The goal is to make this printable page render a dedicated evaluation card for each **selected employee** (from the checkboxes in the table). When printed, each card should start on a fresh page.

## Current State

- **Print Preview Modal**: Renders a single hardcoded card inside `isPrintModalOpen && (...)` modal in `ContractEvaluationBoard.tsx` (lines 819-900).
- **Selected Employees**: The list of selected employee IDs is held in the `selectedEmpIds` state array.
- **Button Behavior**: The "Print Evaluation Cards" button is currently always enabled, regardless of whether any checkboxes are selected.

## Recommended Solution

1. **Button Usability**:
   - Disable the "Print Evaluation Cards" button if `selectedEmpIds.length === 0` to prevent printing empty sets.

2. **Dynamic Cards Rendering**:
   - Inside the print modal, map over the list of selected employees:
     ```typescript
     const selectedEmployees = (expiringQuery.data?.data || []).filter(
       (item) => selectedEmpIds.includes(item.employee_id)
     );
     ```
   - For each selected worker, render the bilingual evaluation card layout, dynamically merging:
     - Worker Name / ឈ្មោះ: `item.full_name`
     - Employee Code / អត្តលេខ: `item.emp_code`
     - Department / ផ្នែក: `item.department?.name`
     - Current Contract / កិច្ចសន្យាបច្ចុប្បន្ន: `item.contract_type?.name`
     - Expiry Date / ផុតកំណត់: `item.contract_to`
     - Basic Salary / ប្រាក់ខែមូលដ្ឋាន: `formatCurrency(item.basic_salary)`

3. **Print Layout Page Breaks**:
   - Wrap each employee card preview in a container with print page-break styling (using Tailwind `break-after-page` or custom print CSS `print:page-break-after-always`) to ensure each card prints on a separate sheet of A4 paper.
   - Hide the modal wrapper styles, close buttons, and background layouts from print mode using `print:hidden` to ensure a clean white sheet with only the card printed.

## Verification

- [ ] Select multiple employees and click "Print Evaluation Cards"; preview shows all selected employees.
- [ ] Card details (Name, Code, Department, Salary, Expiry) correctly match each worker.
- [ ] Printing layout separates cards onto distinct pages (uses page breaks).
- [ ] The "Print Evaluation Cards" button disables when no rows are selected.
- [ ] TypeScript compilation (`npx tsc --noEmit`) and ESLint pass with 0 errors.
