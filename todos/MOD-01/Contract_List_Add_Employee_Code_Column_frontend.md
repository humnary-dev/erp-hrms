# Contract List — Add Employee Code / ID Column

**Source:** User request, 2026-08-24. User asked to: "create task add emp code to contract list, this task store in todos folder."

**Status:** Open — not started. Task/spec only; no implementation yet. (Under AGENTS.md Rule 7, this task is created for user review first before execution.)

---

## Ask

Improve the readability and alignment of contract lists by displaying the unique identifier code (Employee ID or Contract Number) as a dedicated column in the table layout. This applies to:
1. **Contract Evaluation Board (`/workforce/contracts`)**: The main list table displays worker name and Employee Code (`emp_code`) concatenated under a single "Worker Info" column. The request is to split them and display the **Employee ID** as its own dedicated column, matching the layout style of the main Employee Registry grid.
2. **Employee Contract History List (`ContractHistoryTab.tsx`)**: The historical contracts table currently displays `Type`, `From`, `To`, `Basic Wage`, `Status`, and `Action`. It is missing the specific **Contract Number / Code** (`contractNo`), which should be added as a column to match the active contract card details.

## Current State

- **Contract Evaluation Board (`ContractEvaluationBoard.tsx`)**:
  - The table header has `<th className="p-3">Worker Info</th>` (line 415).
  - The table body has a single cell containing both name and code:
    ```typescript
    <td className="p-3">
      <div className="font-semibold text-slate-900 dark:text-slate-100">{item.full_name}</div>
      <div className="text-[10px] text-slate-400 font-mono">{item.emp_code}</div>
    </td>
    ```
- **Contract History Tab (`ContractHistoryTab.tsx`)**:
  - The history table headers are: `Type`, `From`, `To`, `Basic Wage`, `Status`, and `Action` (lines 193-200).
  - The table rows do not render `contract.contractNo` in the columns.

## Recommended Solution

1. **Contract Evaluation Board (`ContractEvaluationBoard.tsx`)**:
   - Update table headers to replace/split "Worker Info" into two columns: **Employee ID** and **Employee Name**.
   - Add a column for **Employee ID** showing `item.emp_code` styled in monospace (`font-mono`).
   - Update the **Worker Name** cell to display only `item.full_name`.

2. **Contract History Tab (`ContractHistoryTab.tsx`)**:
   - Add a new **Contract No** column to the table headers (e.g. after the "Type" column).
   - Update table rows to render `contract.contractNo` in monospace style (`font-mono font-bold`) within the new column.

## Verification

- [ ] Contract Evaluation Board displays a dedicated "Employee ID" column with the worker's `emp_code`.
- [ ] Contract History Tab displays a dedicated "Contract No" column with the contract's `contractNo`.
- [ ] TypeScript compilation (`npx tsc --noEmit`) and ESLint pass with 0 errors.
