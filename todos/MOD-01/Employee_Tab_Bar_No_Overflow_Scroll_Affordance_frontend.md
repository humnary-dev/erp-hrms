# Employee Detail Tab Bar — Replace Hidden-Overflow Scroll with a "More ▾" Menu

**Source:** User, 2026-08-28: "create task visible scroll of tab bar has more tab when user mouse
over tab only." Follow-up, same day: "do you have better way for tab bar more tab, I do not want to
use scroll" — user rejected a scroll-affordance fix and, given a choice of wrap-to-multiple-rows /
"More ▾" overflow menu / vertical sidebar tabs, picked the **"More ▾" overflow menu** (browser-tab-
style: as many tabs as fit stay on one row, the rest collapse into a dropdown).

**Status:** Done

---

## Ask

The Employee Detail page's tab bar has more tabs than fit in the visible width, but there is no
visible indication of that — the user only discovers the hidden tabs when they happen to mouse
over / hover the strip. Fix without relying on scroll at all.

## What happened

While this task file was still open, an external pipeline (unrelated to this session — see
[[openclaw_pipeline]]) independently picked it up, implemented a **scroll-based** fix (a new
`HorizontalScrollStrip` component: edge fade gradients + click-to-scroll arrows, applied to both
`EmployeeDetailPage.tsx`'s tab bar and `RolePermissionsMatrix.tsx`'s category chip strip), and
marked the task Done — before the user's "I do not want to use scroll" follow-up landed. That
scroll-based fix has been **replaced** per the user's actual preference.

## Final implementation

- **New:** `frontend/src/components/ui/OverflowTabBar.tsx` — generic component that measures each
  item's natural width (via a hidden absolutely-positioned measurement copy) against the visible
  container width, renders as many items as fit on one row, and collapses the rest into a "More ▾"
  dropdown (`ChevronDown` trigger, click-outside-to-close via `pointerdown`). Recalculates on
  container resize via `ResizeObserver`. Generic over item type via `items`/`getKey`/`renderItem`/
  `renderOverflowItem`/`isItemActive` props, so both call sites supply their own button markup
  and only the overflow mechanics are shared.
- **Wired into:**
  - `EmployeeDetailPage.tsx`'s 10-tab navigation bar (`EmployeeDetailPage.tsx:40-51` `TABS`).
  - `RolePermissionsMatrix.tsx`'s category filter-chip strip.
- **Removed** (dead code from the superseded scroll-based fix): `HorizontalScrollStrip.tsx`,
  `useOverflowScroll.ts`, and the `.scrollbar-visible` CSS block in `globals.css` (the separate,
  pre-existing `.scroll-fade` utility used by `WorkforceTable.tsx` was left untouched).
- `npx tsc --noEmit` passes clean. Not yet visually verified in a browser this session (Chrome
  extension wasn't connected and Playwright/chromium-cli weren't installed) — user opted to verify
  manually against the already-running dev servers (`restart.sh`) rather than have Playwright
  installed for a one-off check.

## Open questions

- [ ] None outstanding — user confirmed the "More ▾" direction and the implementation is in place.
      Pending only the user's own manual browser check (narrow window on Employee Detail page and
      Admin → Role Permissions Matrix, confirm the dropdown appears and tab-switching works from it).
