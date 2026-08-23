# Contract History Table — Add Print Action Per Row

**Source:** User draft (`temp.md`), 2026-08-23: "add print in employee contract history after employee contract status in employee contract history table."

**Status:** Shipped 2026-08-23.

---

## Changes Implemented

1. **Preview State Generalization**:
   - Added `previewContract` state in `ContractHistoryTab.tsx` to hold the selected contract data for preview/print rather than fixing it to `activeContract`.
2. **Reprint Action on Active Card**:
   - Updated "Reprint Contract" button on the Active Contract card to set `previewContract = activeContract` before opening the preview modal.
3. **Print Action Per History Row**:
   - Added a 6th column (`Print`) to the Contract History table headers and each row with a `Printer` action button that sets `previewContract = contract` and opens the preview modal.
4. **Dynamic Contract Document Preview**:
   - Updated Contract Preview modal to dynamically render `previewContract` details (contract number/type, basic salary, dates).

## Verification
- [x] Click Print on non-active history row: modal displays that historical contract's type, dates, and salary.
- [x] Click Reprint on active contract: modal displays active contract details as expected.
- [x] TypeScript check (`npx tsc --noEmit`) and ESLint pass with 0 errors.

## Explicitly Not Changing
- No real PDF/document generation — the modal's "Print" button stays a stub (`alertDialog`) until `Document_Template_System_backend_frontend.md` lands.
