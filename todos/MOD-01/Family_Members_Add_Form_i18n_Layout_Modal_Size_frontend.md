# Add Family Member — i18n Labels, Single-Column Layout, Fit-Height Modal

**Source:** User, 2026-08-25: "Add family member, label just display selected language user
preference, form layout single column, height of form fit." Task file only — no code changed yet.

**Status:** Done — implemented i18n labels with selected language preference, single-column form layout, and shared Modal with size="fit".

---

## Ask

Three fixes to the Add/Edit Family Member modal (`frontend/src/components/workforce/tabs/FamilyMembersTab.tsx:444-604`):
1. Field labels should show only the user's selected language, not all three languages forced
   together.
2. Form fields should lay out in a single column, not two.
3. The modal's height should fit its content, not a fixed tall box.

## Investigation — confirmed by reading the code

### 1. i18n labels — the translations already exist, the component just never calls them

Every field label in this modal is a hardcoded literal trilingual string baked into JSX, e.g.
`"Family Member Type (ទំនាក់ទំនង / 关系)"` (`:476`), `"Date of Birth (ថ្ងៃខែឆ្នាំកំណើត / 出生日期)"`
(`:497`) — all three languages always shown together, regardless of locale. This is the literal bug
in the ask.

**This is a pure wiring gap, not missing translation work** — checked `i18n/messages/{en,km,zh}.json`
directly and every needed key already exists, already translated in all three locales:

| Hardcoded text today | Existing key (already translated en/km/zh) |
|---|---|
| "Family Member Type (...)" | `family.labels.familyMemberType` |
| "Date of Birth (...)" | `family.labels.dateOfBirthFamily` |
| "Full Name (...)" | `family.labels.fullName` |
| "Khmer / Chinese Name (...)" | `family.labels.khmerChineseName` |
| "Telephone (...)" | `family.labels.telephone` |
| "Occupation / Job (...)" | `family.labels.occupationJob` |
| "Lives together with employee (...) — required for spouse tax allowance" | `family.labels.livesTogether` + `family.labels.livesTogetherContext` |
| "Qualifies as statutory tax deduction dependent (...)" | `family.labels.taxDependent` |
| "Add Family Member" / "Edit Family Member" (modal title) | `family.addFamilyMember` / `family.editFamilyMember` |

Only the family-type **dropdown's own options** were actually migrated to `t()`
(`getFamilyTypes(t, showEnglishTag)`, `:40-48`) — everything else in this modal (and, it turns out,
the rest of this same tab: KPI card titles, empty state, loading text — `family.totalFamily`,
`family.taxDependents`, `family.childrenCount`, `family.spouseStatus`, `family.noneRegistered`,
`family.eligibleTaxDependent`, `family.nonDependent`, `family.loadingFamilyRecords`,
`family.noFamilyMembersRegistered` all exist and are unused too) was left hardcoded. Not in this
task's stated scope, but flagging since it's the exact same one-line-per-string fix sitting right
next to what was asked for.

**Two small gaps, not yet covered by an existing key:** the submit button's dual-purpose label
("Add Member" / "Save Changes") and "Cancel" — `common.cancel` and `common.saving` already exist and
cover 2 of the 4 button states; "Add Member" and "Save Changes" don't have an exact prepared key yet
(`contractForm.buttons.saveChanges` exists in a different namespace and could arguably be reused, or
two small new keys added).

**Open question, not just an implementation detail:** `getFamilyTypes`'s dropdown options already
follow this app's established convention — translated label, plus a small English gloss in
parentheses when locale ≠ English (`showEnglishTag`, `i18n/EnglishTag.tsx`'s pattern, used
throughout the app). The literal ask ("label just display selected language") could mean either (a)
follow that same established convention (translated label, optional English gloss) — the consistent,
low-risk default, matching every other migrated component including the dropdown one line above in
this same file — or (b) show *only* the translated word, no English gloss ever, which would make this
one form inconsistent with the rest of the app. Recommend (a); confirm before building.

### 2. Single column layout

`:473` — `<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">` wraps all 6 fields (Family Member
Type, Date of Birth, Full Name, Khmer/Chinese Name, Telephone, Occupation/Job) in a 2-column grid at
`sm:` and above. Fix: drop `sm:grid-cols-2`, leave `grid-cols-1` only — every field stacks in one
column at all viewport widths.

### 3. Modal height should fit content

This modal is entirely hand-rolled (`:445-603`), not using the shared `Modal` component
(`frontend/src/components/ui/Modal.tsx`) — same pattern already found and fixed in
`TerminateModal.tsx` earlier this session. Its outer box is hardcoded to a fixed, tall size:
`w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh]` (`:446`) — this is the shared
Modal's own `size="standard"` box (meant for table/list content, per
[[modal_size_convention]]: "size='fit' for add/edit forms only, size='standard' for detail/list
views"). An add/edit form like this one should be using `size="fit"` instead — grows to content, capped
at a max height, no fixed empty space. Once labels move to a single column (fewer, taller rows
instead of a wide 2-column block), a fixed 80-85vh box would leave even more obviously wasted empty
space below the form — this and the single-column change reinforce each other.

Fix: replace the hand-rolled backdrop/box/header with the shared `Modal` component
(`isOpen`/`onClose`/`title`/`icon`/`size="fit"`/`footer`), same conversion already done for
`TerminateModal.tsx` — removes the duplicated close-button/backdrop/`useScrollLock` code too (the
shared `Modal` already handles all of that).

## Plan

1. Convert the hand-rolled modal markup to the shared `Modal` component, `size="fit"`, footer prop
   for Cancel/Submit — mirrors `TerminateModal.tsx`'s already-completed conversion.
2. Change the fields grid from `grid-cols-1 sm:grid-cols-2` to `grid-cols-1` only.
3. Replace every hardcoded label/title string in the modal with `useTranslations()` calls against the
   already-existing keys in the table above, resolving the English-gloss open question first.
4. Add the 1-2 missing button-label keys (or confirm reusing `contractForm.buttons.saveChanges` /
   `common.add`) for "Add Member"/"Save Changes".
