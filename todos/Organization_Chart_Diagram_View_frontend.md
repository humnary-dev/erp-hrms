# Organization Chart: Transform Page to Visual Diagram Chart

Design spec and micro-task breakdown for transforming `/core-shared/org-chart` into a visual **Organization Chart Diagram** (tree/flowchart diagram layout with connecting branch nodes, parent-child connectors, plant roots, department branches, and production line leaf cards with supervisor avatars and assignment controls).

---

## 1. Requirements

- **File**: `frontend/src/app/(dashboard)/core-shared/org-chart/page.tsx`
- **Visual Diagram Transformation**:
  - Replaced the flat accordion list with an **Organization Chart Diagram** layout featuring visual connecting lines (tree branches connecting Plant → Department → Sub-department → Production Line).
  - Added interactive view switcher: **Visual Org Diagram** (flowchart tree diagram with connectors and blueprint dot-grid canvas) and **Structured Outline View** (compact list tree).
  - Diagram Node Cards:
    - **Plant Node (Root Level)**: Emerald factory theme, code badge, plant name, location, and designated Plant Supervisor badge with assign/change/clear controls.
    - **Department Node (Branch Level)**: Blue building theme, code badge, department name, authorized headcount, active status, branch expander toggle, and Department Supervisor badge.
    - **Production Line Node (Leaf Level)**: Indigo layers theme, code badge, line name, section, and Line Supervisor badge.
  - Interactive Diagram Controls:
    - Zoom In (`+`) / Zoom Out (`-`) / Reset Zoom (`100%`) controls with scale transform.
    - Expand / Collapse branch nodes with animated branch indicators.
    - Live search highlighting: nodes matching search term are highlighted with animated accent glow while preserving diagram context.
    - Diagram canvas with dot-grid background pattern and horizontal/vertical smooth scrolling.
  - Maintained full modal supervisor candidate search, assign, and clear workflows.

---

## 2. Micro-Task Breakdown

- [x] **Task 1: Spec & Layout Architecture (`frontend/src/app/(dashboard)/core-shared/org-chart/page.tsx`)**
  - Implemented visual diagram tree components with branch connector lines and stem hierarchy.
  - Added view switcher (Visual Diagram vs Compact Outline Tree).
  - Added diagram canvas controls (Zoom In, Zoom Out, Reset, Expand All, Collapse All).
  - **Status**: DONE.

- [x] **Task 2: Interactive Diagram Nodes (`frontend/src/app/(dashboard)/core-shared/org-chart/page.tsx`)**
  - Rendered Plant Root cards, Department Branch cards, and Production Line Leaf cards with connecting stems.
  - Rendered designated supervisor avatar cards directly inside diagram nodes with quick assign/change/clear actions.
  - Connected search filter to highlight matching nodes and auto-expand matching branches.
  - **Status**: DONE.

- [x] **Task 3: Refinement & Verification**
  - Verified accessibility, light/dark theme contrast, responsiveness.
  - Ran `npx tsc --noEmit` and `npm run lint`.
  - **Status**: DONE.

---

## 3. Verification

- [x] `npx tsc --noEmit` (**PASS**)
- [x] `npm run lint` (**PASS - 0 errors**)
- [x] Verified Org Chart diagram rendering, branch connectors, zoom controls, and supervisor assignment interactions.
