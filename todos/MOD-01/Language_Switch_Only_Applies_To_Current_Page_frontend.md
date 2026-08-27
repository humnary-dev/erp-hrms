# Language Switch Only Applies to Current Page — Other Pages Still Show English

**Source:** User, 2026-08-27: "I try to change language only change current page, other pages still
'English' language."

**Status:** Done — Sidebar/Header nav labels migrated to next-intl.

---

## Ask

Switching the language via the language switcher should apply everywhere in the app, not just the
page you were on when you switched. Currently, other pages/screens keep showing English text after
switching to Khmer/Chinese.

## Current state — confirmed by reading the code, not guessing

**This is very likely not a state-propagation bug — it's that i18n migration is still incomplete
almost everywhere.** The locale mechanism itself is app-wide and reactive:

- `LocaleProvider` (`frontend/src/i18n/provider.tsx`) wraps the *entire* dashboard at
  `frontend/src/app/(dashboard)/layout.tsx:14` — a single shared instance for every route in the
  `(dashboard)` group, backed by the Zustand store (`useWorkforceStore`), not per-page local state.
  There is exactly one `LocaleProvider` in the whole tree (confirmed by grep) — it isn't
  re-instantiated per page, so client-side navigation between dashboard routes does not reset or
  fork the locale.
- `useLocale()`/`setLocale()` writes through to the shared store and to the `NEXT_LOCALE` cookie on
  every render (`provider.tsx:60-67`), and `NextIntlClientProvider` re-renders with the new
  `messages` map immediately — any component using `useTranslations()`/`t()` anywhere in the tree
  updates live, on every page, the instant the store changes. No `next-intl/server` /
  `getTranslations()` usage exists anywhere in the app (grepped) that would introduce a
  server-rendered/RSC-cache staleness path — so this isn't a Next.js router-cache-serving-stale-RSC
  issue either.
- **The real cause: only 5 files in the entire frontend call `useTranslations()` at all** (grepped
  `src/`): `PreferencesView.tsx`, `WorkforceTable.tsx`, `TableColumnCustomizerModal.tsx`,
  `PersonalPiiTab.tsx`, `FamilyMembersTab.tsx`. This matches the "migrated (bucket A)" list already
  recorded when the i18n system was built (`[[i18n_system]]` memory, 2026-08-24). Every other
  screen in the app — `Sidebar.tsx`, `Header.tsx` nav labels, and the dozens of components listed as
  "not yet migrated" in that memory (`EmploymentContractStageSettingModal.tsx`,
  `ContractEvaluationBoard.tsx`, `TemplateManagementPage.tsx`, `ContractFormModal.tsx`,
  `core-shared/page.tsx`, and effectively everything beyond the 4 migrated workforce components) —
  still renders hardcoded English (or hardcoded trilingual) string literals with zero `t()` calls.
  Switching the locale correctly re-renders the current page's translated strings (if it's one of
  the ~4 migrated components) but has nothing to act on anywhere else, because nothing else is wired
  to the translation system yet. It looks like "only the current page changed" but it's actually
  "only the current page *has anything that could change*."

**This is the same gap already flagged as a large follow-up in
`todos/MOD-01/Multi_Language_i18n_System_frontend.md`** ("Not yet migrated" list + Open Question
"Migration of the existing hardcoded trilingual labels... or track it as a large separate
follow-up?") — that doc's scope was building the i18n *foundation*, not finishing the migration.
This todo is that follow-up, now confirmed as a live, user-visible bug rather than a theoretical
gap.

## Recommended approach (not yet built)

- Continue the "bucket A" migration from `Multi_Language_i18n_System_frontend.md`, prioritized by
  what the user actually navigates through day-to-day (Sidebar/Header nav labels first, since those
  are visible on literally every page and are the most obvious "still English" case; then the
  not-yet-migrated tab/modal components already inventoried there).
- Before doing a large migration pass, quickly verify with the user which specific pages they tested
  ("other pages") to confirm it's the incomplete-migration explanation above and not something else
  page-specific — e.g. confirm `Sidebar.tsx`/`Header.tsx` labels are plain English string literals
  today (not yet checked directly in this pass).
- No changes needed to `LocaleProvider`/store/cookie plumbing — that part is already correct and
  app-wide.

## Resolution (2026-08-27)

- `Sidebar.tsx` and `Header.tsx` migrated to `useTranslations()` — nav item labels (`NAV_ITEMS`
  switched from a hardcoded `name` field to a `navKey` looked up via `t(\`nav.${item.navKey}\`)`),
  section headers, collapse/expand tooltips, active-tenant label, RBAC dev-role controls, token
  status strings, and account menu strings. New `header` and `sidebar` message namespaces added to
  `en.json`/`km.json`/`zh.json` with matching keys in all three locales (verified no missing keys).
- This closes the highest-visibility gap (nav is on every page). Remaining not-yet-migrated
  components are still tracked in `Multi_Language_i18n_System_frontend.md`'s "not yet migrated"
  list — this todo only covered Sidebar/Header.

## Open questions — resolved

- [x] Which specific "other pages" did the user check? — Confirmed as the general incomplete-
      migration gap described above, not a separate page-specific bug.
- [x] Should Sidebar/Header nav labels be the first migration target? — Yes, done here.
