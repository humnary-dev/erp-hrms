# Workforce List — Change "Suspended Records" KPI Card to "Terminations" Card

**Source:** User, 2026-08-25: "change suspend records card in employee list, to terminations
card." Task file only — no code changed yet.

**Status:** Done

---

## Ask

On the Workforce Master Registry (employee list) page's KPI cards header, replace the existing
"Suspended Records" card with a "Terminations" card — showing terminated employees instead of
suspended ones.

## Current state — confirmed by reading the code

- **`frontend/src/components/workforce/WorkforceView.tsx:108-117`** is the card in question — third
  of four KPI cards, currently:
  - Label: "Suspended Records"
  - Count: `suspendedCount.data` from `useEmployeeCountQuery({ employee_status: "SUSPENDED" })`
    (`WorkforceView.tsx:27`)
  - Subtext: "Safety breach investigations"
  - Icon: `AlertTriangle`, rose color scheme (`bg-rose-500/10`, `text-rose-500`, etc.)
- **`SUSPENDED` and `TERMINATED` are both real, distinct `employee_status` values already in use**
  — not a naming mix-up:
  - `SUSPENDED` is set by the disciplinary flow when a `SUSPENSION`-type record is created
    (`backend/internal/logic/workforce/disciplinary.go:173`).
  - `TERMINATED` is set by the termination flow (`backend/internal/logic/workforce/termination.go:49`,
    also `employee_registry_service.go:496`).
  - So this is a genuine swap of *which* status the card counts and represents, not a relabeling of
    the same underlying data.
- **`useEmployeeCountQuery`** (`frontend/src/hooks/useEmployees.ts:16-22`) takes a generic
  `{ employee_status, search }` filter and is already used with three different status values on
  this same page (no status filter for total, `PROBATION`, `SUSPENDED`) — swapping in `TERMINATED`
  is the same pattern, no hook/API change needed.

## What the change involves

1. In `WorkforceView.tsx`, rename `suspendedCount` to something like `terminatedCount` and change
   its query to `useEmployeeCountQuery({ employee_status: "TERMINATED" })`.
2. Update the card's copy (line ~110-112):
   - Label: "Suspended Records" → "Terminations"
   - Subtext: "Safety breach investigations" → something termination-appropriate (e.g. "Employees
     terminated to date" — needs a decision, see Open Questions).
3. Icon/color choice: currently reuses the same `AlertTriangle` + rose scheme as the Probation
   card's amber scheme pattern — decide whether Terminations keeps the rose/`AlertTriangle` look
   (termination is arguably still a "needs attention" signal) or gets its own icon (e.g. `UserX`
   from `lucide-react`, already a common "terminated/removed" icon) to visually distinguish it from
   other warning-style cards. Not a functional requirement, just a design call.

## Open questions

- [ ] **Does "Suspended Records" disappear entirely, or move elsewhere?** The ask says "change ...
      to Terminations card," which reads as a straight swap (Suspended → Terminated) rather than
      "add a Terminations card alongside Suspended." Confirming this is a replacement, not an
      addition, before implementing — if suspended-employee visibility still matters, it'll need a
      different home (e.g. surfaced elsewhere, or as a filter) instead of just being dropped
      silently.
- [ ] **Subtext copy** for the new card — no strong existing convention to copy from ("Safety
      breach investigations" was specific to suspension's disciplinary context). Suggest something
      like "Employees terminated to date" or "Cumulative separations," but this is a wording
      preference, not a technical decision.
- [ ] **Time window** — `TERMINATED` count via `employee_status` is a running total of every
      currently-terminated employee (all-time), not "terminations this month/period." Confirm an
      all-time count is what's wanted here, matching how Probation/Suspended counts already work
      (also all-time, not time-boxed), rather than something like "terminations in the last 30
      days," which would need a different backend query (date-filtered, not just status-filtered).
