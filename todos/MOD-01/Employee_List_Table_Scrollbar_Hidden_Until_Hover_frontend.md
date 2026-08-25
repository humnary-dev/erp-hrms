# Employee List Table — Hide Scrollbar by Default, Show on Hover

**Source:** User, 2026-08-25: "table scroll disappear by default, visible when mouse move over
table if scroll need." Task file only — no code changed yet.

**Status:** Done — 2026-08-25. Implemented in the working tree (`globals.css:52-78`'s `.scroll-fade`
utility class, applied to `WorkforceTable.tsx:626`'s `overflow-x-auto` div) exactly per this doc's
plan; reviewed and confirmed matching both open-question recommendations below (single-table scope,
slate-300/slate-600 thumb color). Not yet committed — bundled in the same uncommitted working-tree
state as unrelated i18n/preferences changes to `WorkforceTable.tsx`.

---

## Ask

The employee list table's scrollbar should be invisible by default, and only appear when the
mouse is hovering over the table (and only if the table actually needs to scroll).

## Current state — confirmed by reading the code

- **`WorkforceTable.tsx:626`**: the table body is wrapped in a plain `<div className="overflow-x-auto">`
  — this is the horizontal scrollbar that appears whenever the table's columns (there can be many,
  given column customization) exceed the visible width. No vertical scroll exists on the table
  itself — the page's outer scroll is handled separately by the dashboard layout
  (`app/(dashboard)/layout.tsx:19`'s `overflow-y-auto` on `<main>`).
- **No scrollbar-hiding CSS exists anywhere today.** Grepped `globals.css` and the whole frontend
  for `scrollbar` — the only hit is unrelated (`layout.tsx:19`'s `[scrollbar-gutter:stable]`, which
  reserves gutter space to prevent layout shift, not a hide/show behavior). No `tailwind-scrollbar`
  plugin is installed (checked `package.json`), and there's no `tailwind.config.*` file — this
  project uses Tailwind v4's CSS-first setup (`@import "tailwindcss"` in `globals.css`), so this
  needs a hand-written CSS rule, not a plugin config change.
- **This same `overflow-x-auto`/`overflow-y-auto` pattern is used in ~42 other files** across the
  frontend (modals, other tables, scrollable panels) — grepped, not enumerated individually here.
  Only `WorkforceTable.tsx`'s employee list table is explicitly what was asked for, but the same
  visual treatment would likely be expected consistently elsewhere too if a reader compares them
  side by side (see Open Questions).

## What the change involves

A CSS-only "hide scrollbar until the container is hovered" pattern needs both a WebKit rule (Chrome/
Safari/Edge) and a Firefox rule, since the two browser families use entirely different scrollbar
styling APIs:

```css
.scroll-fade {
  scrollbar-width: none; /* Firefox: fully hidden by default */
}
.scroll-fade:hover {
  scrollbar-width: thin; /* Firefox: shown on hover */
}
.scroll-fade::-webkit-scrollbar {
  height: 8px; /* WebKit: track/thumb always exist in the DOM, thumb color does the hiding */
  width: 8px;
}
.scroll-fade::-webkit-scrollbar-thumb {
  background: transparent; /* invisible by default */
}
.scroll-fade:hover::-webkit-scrollbar-thumb {
  background: theme-appropriate color; /* visible on hover, needs a light + dark value */
}
```

- Add this as a new utility class in `globals.css` (alongside the existing hand-written rules like
  the `select` appearance reset already there), then apply it to `WorkforceTable.tsx:626`'s
  `overflow-x-auto` div (e.g. `overflow-x-auto scroll-fade`).
- Needs a light-mode and dark-mode thumb color (this codebase's dark mode is class-based via
  `html.dark`/`@custom-variant dark`, per `globals.css:3`/`18`) — a neutral slate tone consistent
  with the existing `border-slate-200 dark:border-slate-800` palette used around this table would
  match, but exact color is a design call, not a technical one.
- "Only appear ... if scroll need" is already the natural behavior of `overflow-x-auto` — the
  scrollbar (hidden or not) simply doesn't render at all when content doesn't overflow, so no extra
  logic is needed for that half of the ask.

## Open questions

- [ ] **Scope**: apply this only to the Employee List table (`WorkforceTable.tsx`), or turn it into
      a reusable utility class applied consistently across the ~42 other scrollable containers in
      the app? The ask names "the table" specifically, but a one-off fix would look inconsistent
      next to every other scrollable area in the app keeping a normal always-visible scrollbar.
      Recommend building it as a reusable class either way (cheap to do, per the CSS above), then
      deciding rollout scope separately — but confirm before rolling it out everywhere, since that's
      a much bigger visual change than just this one table.
- [ ] **Thumb color** for light/dark mode — not specified by the ask, needs a value picked to match
      the existing slate-based palette.
