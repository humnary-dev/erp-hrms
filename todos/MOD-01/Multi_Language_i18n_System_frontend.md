# Multi-Language (i18n) Support — Real Language Switching + "Show English" Label Tag

**Source:** User, 2026-08-24: "I found, some our web form in this project got 3 language for add
family. our web app will be multiple language, every label control will switch to follow language
setting, if we choose other language, we can tag of label control to see 'English' [i.e. show an
English tag/hint next to a label when a non-English language is active]."

**Status:** Open — not yet built. This is a new architecture capability, not a small fix — there is
currently zero i18n infrastructure anywhere in the frontend.

---

## Ask

1. The whole web app should support multiple languages: every label and control's text switches
   to follow a language setting (not just the family form).
2. When a non-English language is selected, each label/control should be able to show a tag/hint
   revealing what it says in English (an inline "English" gloss), presumably to help users learn or
   verify the term while using a translated UI.

## Current state — confirmed by reading the code, not guessing

**There is no genuine i18n system anywhere in this frontend.** Confirmed by direct search:
- No i18n library installed — `frontend/package.json` has none of `react-i18next`, `i18next`,
  `next-intl`, `react-intl`/FormatJS. Dependencies are limited to Radix UI, TanStack Query/Table,
  Zustand, Tailwind — nothing translation-related.
- No `useTranslation()`/`t()` calls, no locale routing, anywhere in `src/`.
- The root HTML tag is hardcoded: `frontend/src/app/layout.tsx:46` →
  `<html lang="en" className="dark" suppressHydrationWarning>` — never set dynamically.
- No language switcher UI exists anywhere — checked `Header.tsx` and every settings modal
  (`ProfileSettingsModal.tsx`, `PaymentSettingsModal.tsx`, `PolicySettingsModal.tsx`,
  `AttendanceSettingsModal.tsx`) — none reference language/locale. The only "Globe" icons in the app
  are unrelated decorative icons (labeling a plant as international, a template as "global"), not
  language controls.

**What the user actually found in the "add family" form (and it turns out this same pattern repeats
across many other forms) is NOT a language-switching mechanism — it's static, always-on trilingual
label text baked directly into English string literals.** E.g.
`FamilyMembersTab.tsx`:
```
{ value: "SPOUSE", label: "Spouse (ប្តី/ប្រពន្ធ / 配偶)", icon: Heart },
```
and
```jsx
<label className={labelCls}>Family Member Type (ទំនាក់ទំនង / 关系)</label>
```
English, Khmer, and Chinese are always shown together, in that fixed order, inside one string —
there's no toggle, no per-language state, nothing to switch. The exact same pattern (with the same
explicit intent, per its own code comment `// 3-Language Marital Status (English, Khmer, Chinese)
matching Gender pattern`) exists in `PersonalPiiTab.tsx`'s `MARITAL_STATUSES`/`GENDERS`/
`EMERGENCY_RELATIONSHIPS` arrays.

### Full inventory of hardcoded trilingual/bilingual UI-label text (scanned 2026-08-24)

Grepped every file under `frontend/src` containing Khmer-script characters (U+1780–U+17FF) to get
a complete, not-approximate migration scope. Three distinct buckets came out of this — only the
first is actual in-scope UI-chrome text for this task:

**A. Real hardcoded UI-chrome labels — the actual migration target (9 files, ~100 strings):**
- `components/workforce/WorkforceTable.tsx:61-89` — all 19 entries in the column-catalog list
  (`empCode`, `badgeNo`, `lastName`, `gender`, `joinDate`, `basicWage`, `positionBonus`, etc.),
  each `"English Label (ខ្មែរ)"`.
- `components/workforce/TableColumnCustomizerModal.tsx:45-49` — the 5 column-category group
  headers (`core`, `org`, `employment`, `allowance`, `contact`), same bilingual pattern.
- `components/workforce/tabs/PersonalPiiTab.tsx:77-98` (the `MARITAL_STATUSES`/`GENDERS`/
  `EMERGENCY_RELATIONSHIPS` constants) **and** ~10 more inline JSX labels at
  lines 212, 489, 514, 539, 586, 598, 617, 631, 656, 676, 730 — trilingual EN/KM/CN throughout.
- `components/workforce/tabs/FamilyMembersTab.tsx:38-41` (`FAMILY_TYPES` constant) **and** 8 more
  inline JSX labels at lines 467, 488, 499, 510, 521, 532, 553, 566 — trilingual.
- `components/workforce/settings/EmploymentContractStageSettingModal.tsx:100,130,143,156,169` —
  5 bilingual EN/KM labels (contract-stage policy settings).
- `components/workforce/contracts/ContractEvaluationBoard.tsx:314,628,637,678-680,723,744-746,803`
  — ~10 bilingual EN/KM headers and `<option>` labels.
- `components/admin/TemplateManagementPage.tsx:41-51` (two constants: template type, termination
  reason) **and** lines 327, 415 — mixed bilingual/trilingual.
- `components/admin/ContractFormModal.tsx:234,266` — 2 bilingual field labels.
- `app/(dashboard)/core-shared/page.tsx:345-368` — 24 lines: hardcoded `other_name`/`display_name`
  trilingual strings inside two frontend-side constant arrays (a contract-type catalog and a
  nationality catalog) that live directly in the page component rather than coming from the
  backend. **Separate concern worth flagging alongside this task**: `NationalityList` is a real
  backend endpoint (`IEmployeeRegistry.NationalityList`, `internal/service/workforce.go`) — this
  page may be showing a hardcoded demo list instead of that live endpoint, which is a data-wiring
  bug independent of i18n, not something to fix as part of this task.

**B. Bilingual *entity data* fields — not UI-chrome, exclude from the label-migration scope:**
`components/core-shared/PlantDetailPage.tsx:92,95` and `lib/api/plants.ts:120,126-127`
(`name_khmer`/`address_khmer` — a plant's own Khmer name/address, the same kind of per-entity
bilingual data as the already-noted `other_name` convention). These stay as tenant-entered data,
untouched by this task, same reasoning as the `other_name` fields already called out above.

**C. Placeholder examples, not translatable labels** — `placeholder="..."` attributes showing an
*example* of Khmer input text (not UI copy to translate): `PersonalPiiTab.tsx:377`
(`"e.g. ជា សុខា"`), `FamilyMembersTab.tsx:513`, `MasterDataManagementModal.tsx:643`,
`ShiftTypeConfigModal.tsx:189`, `HolidayCalendarModal.tsx:163`, `TemplateManagementPage.tsx:419`,
`ContractFormModal.tsx:240`. These demonstrate what to type into a bilingual-name field — different
treatment than a static label (arguably left as-is, or translated separately as example copy).

**D. Not app UI at all** — `mocks/handlers.ts` (MSW mock/test fixture seed data — Khmer position
names, plant names/addresses used only by the mock API layer, never rendered as static label
chrome). Irrelevant to this task.

**Separately, there's an app-wide `other_name`/`otherName` bilingual-name *data* convention** — a
second free-text name field (typically Khmer/Chinese) paired with the primary `name` field, present
on many DTOs (positions, grades, skills, contract types, holidays, templates, family members, etc.
— confirmed across `types.ts`/`masterData.ts`) and always displayed together (e.g.
`{member.name} {member.other_name && <span>({member.other_name})</span>}`). This is a database
column convention for entity master data (one tenant might name a "Sewing Line" position with a
Khmer alias), not a UI display-language mechanism — worth distinguishing clearly, since real i18n
work should not be confused with or accidentally break this existing data pattern.

**Framework context relevant to library choice:** the app uses Next.js 16 App Router (confirmed via
the running dev server: `next-server (v16.3.0)`, `src/app/(dashboard)/...` route groups). This
matters for i18n library choice — see Recommended approach.

**No per-user preference persistence exists anywhere today — this needs new backend storage, not
just a frontend toggle.** Confirmed by reading the schema and the one modal that sounds like it'd be
the place for this: `users` (`manifest/sql/migrations/000001_extensions_core_shared.up.sql:25-38`)
has no preference columns at all — just `email`, `full_name`, `role`, `employee_id`, `is_active`,
`last_login_at`, `mfa_enabled`. `ProfileSettingsModal.tsx` (despite its name) is actually a
**tenant-wide policy settings screen** (age restriction, national ID length, wage ceiling, contract
patterns via `fetchProfileSetting`/`updateProfileSetting`) — not a personal per-user preferences
screen. The only thing resembling a saved "preference" today is theme mode, and that's
`localStorage`-only (`hrms-theme-storage` key), never synced server-side — so it doesn't survive a
different browser/device either. **Given the user's explicit direction (2026-08-24): the language
choice must be a real, saved user preference — not something re-selected every session/device** —
this rules out a `localStorage`-only implementation as the primary mechanism; see Recommended
approach.

## Recommended approach (not yet built)

This is a real architecture task, not a drop-in fix. Rough shape:

1. **Pick an i18n library that fits Next.js App Router.** `next-intl` is built specifically for App
   Router (locale-aware routing, server/client component support) and is the more natural fit
   given this app's structure; `react-i18next` is more manual to wire into RSC/App Router. This
   needs a deliberate choice, not a default — see Open Questions.
2. **Extract hardcoded UI strings into translation resources**, starting with the highest-traffic
   surfaces (employee registry, the tabs on `EmployeeDetailPage.tsx`) rather than attempting the
   whole app in one pass — there are dozens of components with inline label text.
3. **Migrate the "bucket A" inventory above (9 files, ~100 strings)** into real translation keys —
   once real switching exists, permanently showing Khmer+Chinese inline regardless of the selected
   language makes little sense (the user can already switch to Khmer or Chinese directly). Leave
   bucket B (entity bilingual-data fields) and bucket D (mock fixtures) untouched; bucket C
   (placeholder examples) is a judgment call per field.
4. **Language switcher UI** — likely `Header.tsx` (a locale selector). Persistence must be
   **server-side, tied to the user account**, not `localStorage`-only: add a `preferred_language`
   column to `users` (or a small `preferences` JSONB column if other per-user preferences are
   anticipated soon — e.g. theme could eventually move here too), plus a GET/PATCH endpoint (or
   fold it into the existing user/profile fetch if one exists for the logged-in user) so the choice
   follows the user across browsers/devices and is applied automatically on login — no re-selecting
   every session. `localStorage` can still cache the value for instant paint before the server
   round-trip resolves, but the server value is authoritative and wins on conflict.
5. **"Show English" tag** — a small inline affordance next to a label (e.g., a hover tooltip or a
   small `(EN: ...)` suffix) that appears only when the active language isn't English, showing the
   English source string. This is a UI detail on top of whatever i18n library is chosen — most
   libraries make the English fallback string easily accessible for exactly this kind of gloss.
6. **Keep the `other_name` data convention untouched** — it's orthogonal (tenant-entered bilingual
   master-data labels), not part of this UI-language-switching feature.

## Open questions

- [ ] **Target languages**: which languages, concretely? The existing static-text pattern suggests
      English/Khmer/Chinese as the working set for this tenant's factory-floor context, but confirm
      before building translation files around an assumed set.
- [ ] **Library choice**: `next-intl` (App-Router-native) vs. `react-i18next` vs. something else —
      any existing preference, or is this open for a recommendation? (Leaning `next-intl` given the
      App Router structure already in place.)
- [ ] **Scope/rollout**: whole app in one pass, or an incremental rollout starting with specific
      high-traffic screens (e.g. employee registry + detail tabs first)? Given the number of
      components with inline text, a full-app pass is a large, multi-session effort.
- [x] **Resolved: where does the language preference live?** Per user, persisted server-side (new
      `users.preferred_language` column or equivalent) — user confirmed 2026-08-24 it must be a
      saved preference, not something re-selected every time. Still open: does a **tenant-level
      default** make sense too (new users/employees start on the tenant's default language until
      they override it), or is every user's language independent with no tenant default?
- [ ] **Migration of the existing hardcoded trilingual labels** — rewrite each one into the new
      translation system as part of this task, or track it as a large separate follow-up once the
      i18n foundation lands?
- [ ] Does role-based content (e.g. RBAC-gated labels, dynamic data like employee names) need
      translation at all, or is this scoped to static UI chrome (labels, buttons, headers, empty
      states) only — leaving actual data (names, addresses) untranslated as expected?
