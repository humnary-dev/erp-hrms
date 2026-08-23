# No Raw `SNAKE_CASE`/`_` Text in Rendered UI

## Core Principle
Backend enum values, DB codes, and `snake_case`/`SCREAMING_SNAKE_CASE` field names are wire-format identifiers, not copy. Nothing shaped like `SYSTEM_ADMIN`, `COST_CENTERS`, `UNDER_INVESTIGATION`, `FIXED_AMOUNT`, or `field: national_id` may reach a user-visible surface as-is — not in JSX text, not in `placeholder`/`title`/`aria-label` props, not in `<option>` labels, not in a hardcoded string literal typed that way in the first place.

This project already has the tool for this: `formatLabel()` in `frontend/src/lib/formatters.tsx`. `formatLabel("COST_CENTERS")` → `"Cost Centers"`. There is no excuse for a raw enum leaking through — the fix is always a one-line wrap at the render call site, never a data-layer change.

## Rule
When writing or generating any new frontend code (applies equally to `deep-gemma` scaffolding, Antigravity hand-edits, Claude Code, and human-written code) that renders a value sourced from:
- a backend DTO field holding an enum/status/category/type/code/role (`.status`, `.role`, `.category`, `.calc_type`, `.code`, `.type`, `.action`, `.fieldName`, `.changeReason`, or similar), or
- a hardcoded constant/option list meant to mirror a backend enum (e.g. a `<select>` built from `ALL_ROLES`, `PERMISSION_MODULES`, a local `_OPTIONS` array),

that value MUST be passed through `formatLabel(...)` (import from `@/lib/formatters`) — or an equivalent explicit human-readable label lookup — before it lands in anything a user reads. Never paper over a raw value with a CSS `text-transform: lowercase`/`capitalize` band-aid; that changes case, not meaning, and still isn't a real label (`system_admin` is not "System Admin").

When writing a brand-new hardcoded UI string (a button label, an `<option>` text, a status badge), just don't type an underscore into it — write the human label directly (`"Payroll Manager"`, not `"PAYROLL_MANAGER (Payroll Manager)"`).

## Self-Check Before Marking UI Work Done
Before considering any new or edited component finished, grep the touched file(s) for a raw enum leak:
```bash
grep -nE '>[^<]*[A-Z]{2,}_[A-Z_]+[^<]*<|"[a-zA-Z_]*_[a-zA-Z_]*"[^,)]*(placeholder|title|aria-label)' <changed files>
```
Or simpler in review: read every JSX text node and string prop you just wrote/touched and ask "would a non-technical user see an underscore or an ALL_CAPS backend code here?" If yes, wrap it in `formatLabel(...)` before calling the task done.

See `todos/Raw_Underscore_Text_In_UI_Cleanup.md` for the first sweep this rule was written after — 15 pre-existing sites across 9 files where this exact gap already happened.
