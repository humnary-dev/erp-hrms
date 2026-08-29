# Training Board — Apply Minimal/Clean Layout Idea

**Source:** User request (chat, 2026-08-29): "create task to use our idea on training I want to see what is different."
**Status:** Done

---

## Ask

Apply the clean/minimal-layout design idea (discussed earlier in this session) to the Training board specifically, so the user can see a concrete before/after of what changes. The idea, in the user's words: "I just clean and clear design do not want to have many layout control to mess user eyes. more card, more toolbar layout will make user more confuse." Global search already exists in the app bar (`frontend/src/components/layout/GlobalSearch.tsx`) — per-module search/filter UI should only exist where it earns its keep, not by default.

## Current state — confirmed by reading the code

`frontend/src/components/workforce/training/TrainingBoard.tsx` currently stacks, top to bottom:
1. Header row with page title + action buttons: **Print (N)** and **Add new** (~line 260-274).
2. A `grid grid-cols-2 md:grid-cols-3` row of **3 stat cards** (Sessions (page), Listed total, Page) — each its own bordered/shadowed box (~line 277-296).
3. A separate bordered/shadowed **toolbar card** containing:
   - A local search input ("Search programme, location, trainer...") (~line 298-312).
   - A **Filters** button that opens `TrainingFilterModal` (programme / period / position) with an active-count badge (~line 314-326).
   - A conditional **active-filter chip row** (Programme / Position / Period chips + "Clear all filters") (~line 329-360).
4. The actual session list/board below that.

That's 2 separate card containers just for controls, before the data even starts — exactly the "more card, more toolbar" pattern the user flagged as confusing.

## Recommended direction (for review, not yet decided)

- Fold the 3 stat cards into a single slim inline strip (e.g. plain text/badges next to the page title) instead of 3 separate bordered cards — stats here are informational, not actionable, so they don't need card-level visual weight.
- Merge the search input + Filters button into one row directly under the header (no separate bordered "toolbar card" wrapper) — reduces the container count from 2 to 0 extra boxes.
- Re-evaluate whether the local search box is pulling weight beyond what global search covers (it searches programme/location/trainer within *this list* specifically, filtered by period/programme/position — that's plausibly legitimate in-page filtering, not redundant with global search, since global search finds a single employee/entity, not "sessions matching X". Confirm this reasoning holds before removing it).
- Keep the filter chips row only when filters are active (already conditional) — no change needed there.

## Open questions

- Confirm scope: layout/visual consolidation only (no behavior change to search/filter logic), or also open to removing the local search box entirely in favor of global search?
- Should this pattern (slim stat strip, no toolbar-card wrapper) become the new default for other module boards (Disciplinary, Transfers, Union boards use similar card-heavy layouts), or is this a one-off for Training to evaluate first?
- Any specific visual mock/reference the user has in mind for "clean and clear," or should this be Claude's judgment call within the existing design system (Tailwind + shared Modal/OverflowTabBar conventions)?
