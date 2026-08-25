# Family Members & Tax Dependents — Card Grid to Table Layout

**Source:** User, 2026-08-25: "crate task change layout of family members and tax dependents to
table." Task file only — no code changed yet.

**Status:** Done — Replaced card grid with table layout matching `ContractHistoryTab.tsx` convention, with DOB & Age combined, PII masking, i18n English gloss tags, and an inline `colSpan={8}` delete-confirmation row.

---

## Ask

Replace the current 2-column card grid on the Family tab (`frontend/src/components/workforce/tabs/FamilyMembersTab.tsx:298-455`)
with a table layout, matching the row/column convention already used by the sibling Contract
History tab in the same employee detail page.

## Investigation — confirmed by reading the code

### Current layout: one card per family member

`FamilyMembersTab.tsx:298-455` renders `members.map(...)` into a `grid grid-cols-1 md:grid-cols-2`
of cards. Each card (`:306-455`) packs in:
- Type icon + label, name (+ `other_name` alias), edit/delete icon buttons (`:311-350`)
- A 2x2 sub-grid: Date of Birth (+ computed child age badge), Job, Telephone (now masked via
  `maskPii()` with the tab-level "Unmask PII" toggle just added), Living Together yes/no (`:352-412`)
- A "Tax Relief Status" pill: eligible/non-dependent badge (`:414-428`)
- An inline delete-confirmation block that replaces part of the card when `deletingId === member.id`
  (`:430-450+`)

### Reference pattern already established in this same detail page: Contract History tab

`ContractHistoryTab.tsx:190-231` is the existing table convention to copy, not invent fresh:
```
<div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
  <table className="w-full text-left border-collapse text-xs">
    <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400
                       uppercase text-[10px] font-mono font-semibold tracking-wider
                       border-b border-slate-200 dark:border-slate-800">
      <tr><th className="px-3 py-2.5">...</th>...</tr>
    </thead>
    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-950/40">
      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
        <td className="px-3 py-2 ...">...</td>...
      </tr>
    </tbody>
  </table>
</div>
```
Same header/row/hover classes, same `overflow-x-auto` wrapper for narrow viewports. Reusing this
verbatim keeps the two tabs visually consistent rather than introducing a second table style.

## Plan

1. Wrap the table in the same `overflow-x-auto rounded-lg border ...` container as
   `ContractHistoryTab.tsx:190`.
2. Columns (left to right, mirroring what the card currently shows): Type (icon + label), Name
   (+ other_name as a small suffix), Date of Birth (+ age badge for CHILD rows), Job, Telephone
   (via `maskPii()`, respecting the existing `showUnmasked` toggle), Living Together (Yes/No),
   Tax Relief (eligible/non-dependent badge), Actions (edit/delete icon buttons, right-aligned —
   matches Contract History's right-aligned Action column).
3. Delete confirmation: the current inline in-card block (`:430-450+`) doesn't have an equivalent
   table-row treatment establishe elsewhere in this codebase — options are (a) a confirm row that
   replaces the row's cells when `deletingId === member.id` (same conditional-render idea, table
   row instead of card), or (b) a small confirm popover/modal instead of inline replacement. Needs
   a decision before implementing; (a) is the more direct port of existing behavior.
4. Empty state (`:277-296`) and the 4 KPI metric cards above the list (`:203-238`) are unaffected —
   only the `members.map(...)` grid becomes a table.
5. Keep `canEdit` gating exactly as-is for the edit/delete action cells.

## Open questions

- Delete-confirmation treatment in a table row (see Plan step 3) — confirm before building.
- Card view showed DOB and age together in one cell; table columns are narrower — confirm DOB and
  age badge should stay combined in one column vs. splitting into two columns.
