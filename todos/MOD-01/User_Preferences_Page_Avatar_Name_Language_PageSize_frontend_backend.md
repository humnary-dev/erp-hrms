# User Preferences Page — Avatar, Display Name, Language, Rows-Per-Page (+ Remove Language Switcher From App Bar)

**Source:** User, 2026-08-25: "create task click 'User avatar' show user's 'Preference Page' user
can change avatar, user display name, language selection, number record per pages. task store
todos. make sure language selection work, right now it won't work, remove it from app bar too."

**Status:** Open — not yet built.

---

## Ask

1. Clicking the user avatar (top-right of the app bar) should open a "Preference Page" where the
   user can change: their avatar, display name, language selection, and rows-per-page.
2. Fix language selection — it doesn't currently work.
3. Remove the language switcher from the app bar (it moves into the new Preferences Page instead).

## Current state — confirmed by reading the code, not guessing

- **The user avatar is not clickable at all today.** `Header.tsx:187-196` — the avatar is a plain
  `<div>` with a `<User />` icon, no `onClick`, no link, no dropdown. Only the separate Logout
  button next to it (`Header.tsx:197-203`) does anything. This is genuinely new functionality, not
  a wiring gap.
- **No "Preferences Page" (or anything like it) exists.** The only thing with "Profile" in its name
  is `ProfileSettingsModal.tsx` — already confirmed in an earlier pass to actually be **tenant-wide
  policy settings** (age restriction, national ID length, wage ceiling, contract patterns), not
  personal user preferences. Keep this task's new page clearly separate and clearly named so it
  doesn't get confused with that one — maybe worth renaming `ProfileSettingsModal` at some point
  since its name is actively misleading, but that's a separate cleanup, not this task.
- **Per-field backend readiness is very uneven — this isn't one small feature, it's four different
  ones bundled together:**
  - **Language**: real GET/PUT already exists (`/user-preferences/language`,
    `user_preferences_service.go`), persisted on `users.preferred_language`, already wired into
    login. This field just needs a home in the new page instead of the app bar.
  - **Rows-per-page**: **mostly already built, just not fully wired.** `WorkforceTable.tsx` already
    fetches a per-user, server-persisted setting on mount (`useUserTableSettingQuery("workforce_table")`
    → `GET /user-settings/table-columns`, which includes `page_size`) and applies it
    (`WorkforceTable.tsx:154-155`). But the "Rows per page" `<select>` in the table footer
    (`WorkforceTable.tsx:655-661`) only calls local `setPageSize(...)` on change — **it never calls
    `useSaveUserTableSettingMutation` to persist the new value**, so a changed page size is lost on
    reload/reload-elsewhere. This is a small, concrete bug fix, not new infrastructure. Also note:
    this setting is currently scoped per-table (`table_key: "workforce_table"`) — decide whether
    "number record per pages" in the new Preferences Page should be one global default that seeds
    every table's page size, or just fix this one table's persistence gap.
  - **Display name**: `users.full_name` exists as a column, but there is **no self-service update
    endpoint anywhere** — grepped every `api/v1/*.go` route; the only `/users` route is
    `GET /users` (`org_structure.go:129`, a read-only tenant directory listing, not a per-user
    update). Needs a new `PATCH /users/me` (or similar) endpoint plus RBAC entry.
  - **Avatar**: `users` has **no avatar/photo column at all** (confirmed against
    `manifest/sql/migrations/000001_extensions_core_shared.up.sql:25-38` plus the `preferred_language`
    addition in `000081`). This needs a real design decision before backend work starts — see Open
    Questions: is "user avatar" the same thing as the linked employee's existing photo
    (`users.employee_id` → `employees.photo_url`, already fully built via `EmployeePhotoAvatar.tsx`
    + `POST/GET /employees/:id/photo`), or a separate user-account-level image (needed for accounts
    with no linked employee, e.g. a pure `SYSTEM_ADMIN` login)?
- **Language selection "doesn't work" — most likely cause identified, but not live-confirmed this
  session (see note below).** The i18n plumbing itself checks out correctly by reading the code:
  `next-intl` is wired, `en.json`/`km.json`/`zh.json` have identical 262-key coverage (verified in
  an earlier pass), the Zustand store + cookie sync + `NextIntlClientProvider` all correctly
  propagate a locale change. **But only 4 files in the whole app actually call `useTranslations()`**
  (`WorkforceTable.tsx`, `TableColumnCustomizerModal.tsx`, and partially `PersonalPiiTab.tsx`/
  `FamilyMembersTab.tsx` — and for those last two, only their small enum-array constants, not the
  bulk of their inline labels — see `AGENTS.md` Pitfall #10 for the specifics). **Switching the
  language to Khmer or Chinese today changes almost nothing visible anywhere in the app**, since
  the overwhelming majority of UI text was never migrated off hardcoded English strings. That's
  very plausibly what "it won't work" means in practice, even though the underlying switch
  mechanism itself is sound.
  - **Caveat: this was not confirmed via a live click-through this session.** Browser automation
    repeatedly failed while attempting to test this (a click that froze the tab's renderer, then a
    navigate that timed out, then the browser session dropping outright twice) — per this project's
    own guidance on not hammering a failing browser action, that attempt was abandoned rather than
    retried further. The coverage-gap explanation above is a strong, code-confirmed hypothesis, not
    a confirmed root cause — a real click-through (in a fresh, stable browser session) should be the
    first step of actually fixing this, in case there's *also* a genuine runtime bug on top of the
    coverage gap.

## Recommended approach (not yet built)

1. **Make the avatar clickable** — navigate to a new route (e.g. `/preferences` or
   `/settings/preferences`) or open a dropdown with a "Preferences" entry (could fold Logout into
   the same dropdown while at it, though that's a UX call, not a requirement).
2. **Build the Preferences Page** with four sections:
   - Language — reuse the existing `/user-preferences/language` GET/PUT and the existing
     `LanguageSwitcher`-adjacent logic (`useLocale()`, `saveLanguagePreference`), just relocated.
   - Rows-per-page — fix the missing persistence call in `WorkforceTable.tsx` first (or as part of
     this task), then decide the global-vs-per-table scope question above.
   - Display name — new `PATCH /users/me`-style endpoint, RBAC entry, frontend form + mutation.
   - Avatar — depends entirely on the Open Questions decision below; scope is very different
     depending on the answer.
3. **Remove `<LanguageSwitcher />` from `Header.tsx:93`** once it has a new home on the Preferences
   Page — don't leave both places able to change it (one source of truth for where this control
   lives).
4. **Actually reproduce the language-selection bug in a live browser session** before assuming the
   coverage-gap explanation is the whole story — confirm no console errors, no broken click, no
   dropdown-that-does-nothing, separate from "not enough text is translated yet."

## Open questions

- [ ] **Avatar semantics**: same as the linked employee's photo (reuse `EmployeePhotoAvatar`
      infrastructure — fast, but doesn't cover users with no linked employee), or a genuinely
      separate user-account avatar (new column, new upload endpoint, more work but covers every
      account type)?
- [ ] **Rows-per-page scope**: one global preference that seeds every table, or fix the existing
      per-table (`table_key`) persistence as-is and let each table remember its own value
      independently (as currently designed, just currently broken)?
- [ ] **Preferences Page location**: a real route, or a modal (matching most of this app's other
      settings surfaces, which are modals, not pages)? The user said "Page" specifically — confirm
      that's deliberate before building a modal instead.
- [ ] Should `ProfileSettingsModal.tsx` be renamed at some point to stop colliding in name with this
      new, actually-personal preferences surface? Not this task's job, but worth flagging so nobody
      later confuses the two from the name alone.
