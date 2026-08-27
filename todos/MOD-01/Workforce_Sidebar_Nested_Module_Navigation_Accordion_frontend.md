# Workforce Sidebar — Nested Module Navigation (Accordion)

**Source:** User, 2026-08-27: asked how modern ERP-HRMS products layout a growing Workforce /
Employee Onboarding sidebar (Employee List, Termination Board, Contract Evaluation, Contract
Management, Dept/Line Transfer, Disciplinary, Training, …); accepted the recommendation to keep
the top rail as modules-only and nest Workforce features under expandable groups. Prompt:
"create task to your recommendation". Implemented 2026-08-27 on follow-up: "you implement this task".

**Status:** Done

---

## Ask

Restructure the left sidebar so Workforce (and, by the same pattern later, other modules) no longer
grow as flat top-level peers. Implement **Pattern A — accordion sidebar**:

1. Top rail stays **module-only** (~7–9 items): Core Shared, Workforce, Roster, Time & Attendance,
   Payroll, Compliance, Analytics, ESS Kiosk.
2. **Workforce** expands in-place into grouped children (People / Contracts / Organization /
   Conduct & growth).
3. Move today's top-level **Contract Evaluation & Renewal** link under Workforce → Contracts
   (it is already routed under `/workforce/contracts`, so treating it as a sibling module was the
   IA smell this task fixes).
4. Preserve mini-sidebar (collapsed) mode: module icons only; Workforce hover/flyout (or expand on
   click) surfaces the grouped children.
5. Deep-link highlighting: when the path matches a child (e.g. `/workforce/contracts`), both the
   Workforce parent and that child show as active; parent stays expanded.

---

## What shipped

- `frontend/src/components/layout/Sidebar.tsx` — typed `NAV_MODULES` tree; Workforce accordion with
  People → Employee List (`/workforce`) and Contracts → Evaluation & Renewal (`/workforce/contracts`);
  Contracts removed from top-level peers; longest-prefix child active matching; mini-rail interactive
  flyout for modules with children (tooltip for leaves); vanity badges (`2,412`, `12 items`) dropped;
  Renew action-queue badge kept on contract evaluation.
- Organization / Conduct & growth sections **omitted** until real App Router pages exist (no dead `#`).
- i18n: `sidebar.sections.*`, `sidebar.nav.employeeList`, `sidebar.nav.contractEvaluation`,
  `expandModule` / `collapseModule` in **en / km / zh**.
- Accordion open state: `userOverride ?? moduleActive` (auto-open on route; manual toggle without
  Zustand persistence — open question resolved as "auto-expand is enough for v1").

## Acceptance criteria

- [x] Top-level sidebar shows modules only; Contracts is no longer a top-level peer of Workforce.
- [x] Workforce accordion expands/collapses; auto-expands when any Workforce child route is active.
- [x] `/workforce` and `/workforce/contracts` remain reachable and correctly highlighted.
- [x] Mini-sidebar still usable: Workforce children reachable via flyout without forcing full expand.
- [x] en / km / zh labels present for every new nav/section string; no hardcoded English in JSX nav labels.
- [x] Dark mode + existing theme tokens preserved.
- [x] Empty / unimplemented boards omitted — no new dead `#` links.
- [x] `npx tsc --noEmit` clean; `eslint` clean on `Sidebar.tsx`.

## Open questions — resolved

- [x] Terminations: omit from nav until a dedicated route exists (do not fake a status-filter link yet).
- [x] Accordion expand persistence: not in Zustand for v1; route-based auto-open + session override.
