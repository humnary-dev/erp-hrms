# Telephone/Mobile Fields — No Format Enforcement Anywhere, Free Text Accepted

**Source:** User, 2026-08-25: "telephone control, allow telephone entry format, I just try type word
and it can entry [enter]." Task file only — no code changed yet.

**Status:** Done — implemented PhoneInput and isValidPhone on frontend (keystroke filtering, inputMode='tel', blur/submit validation) and registered `phone` validator rule on backend request DTOs.

---

## Ask

Telephone/mobile input fields should only accept a valid phone-number format — today they accept
literally anything, including plain words.

## Investigation — confirmed by reading the code: this is real, and worse than a UI polish gap

Grepped every phone-related input in the app. **Every single one is a plain `<input>` with no
`type="tel"`, no `pattern`, no `inputMode`, no keystroke filtering, and no blur/submit validation**:

| Field | File | Notes |
|---|---|---|
| Mobile Primary Phone | `frontend/src/components/workforce/wizards/AddEmployeeWizard.tsx:246-252` | `type="text"`, placeholder `"0908881234"`, only checked for a hardcoded duplicate-detection string (`:114`), never for being a phone number at all |
| Primary Mobile | `frontend/src/components/workforce/tabs/PersonalPiiTab.tsx:725-732` | same |
| Secondary Mobile | `PersonalPiiTab.tsx:733-740` | same |
| Emergency Contact Mobile | `PersonalPiiTab.tsx:765-772` | same |
| Telephone (family member) | `frontend/src/components/workforce/tabs/FamilyMembersTab.tsx:528-537` | same |

**No shared phone input component or formatting utility exists anywhere** in the codebase to fix
this once and reuse — each of these 5 fields is its own independent, ad hoc `<input>`.

**And it's not just a frontend gap — there is zero backend validation either**, so even if a request
bypassed the browser UI entirely (or a future field forgets the frontend fix), garbage still saves:
- `MobilePrimary` (`backend/api/v1/workforce/employees.go:152`): `v:"required"` only — no format.
- `MobileSecondary`, `EmergencyContactMobile` (`employees.go:50-52`,`153-155`,`208-210`): no
  validator tag at all, not even `required`.
- `Telephone` (family member, `backend/api/v1/workforce/position_compensation.go:354,372,390`): no
  validator tag at all.

**Related, out-of-scope context found while investigating**: `mobile_hash_backfill.go` hashes
`mobile_primary`/`mobile_secondary` for duplicate detection using the raw stored string, with no
normalization step (no stripping of spaces/dashes, no country-code canonicalization). This means two
formatting variants of the same real number (`"012 345 678"` vs `"012345678"`) would currently hash
differently and **not** be caught as a duplicate — a separate, real gap, but a different fix
(normalize-before-hash) from this task's "don't accept non-phone text at all." Flagging so it isn't
conflated with this task, and so whoever picks either one up knows the other exists.

## What the fix likely involves

1. **A shared phone-input pattern** (component or a small reusable prop bundle — `inputMode="tel"`,
   an `onKeyDown`/`onChange` filter, a shared regex) so all 5 current fields (and any future one) get
   this once, not five separate ad hoc fixes that can drift out of sync.
2. **Client-side**: restrict what can be typed (digits, plus a small allowance for spaces/`-`/leading
   `+` for international numbers — see Open Question 1 on exact strictness) and/or validate on
   blur/submit with a clear inline error, matching how `AddEmployeeWizard.tsx` already does an
   on-blur check for other things (`handleMobileBlur`, `:113` area) — reuse that existing pattern
   rather than inventing a new one.
3. **Backend**: add a `v:"regex:..."` (or equivalent) validator to `MobilePrimary`, `MobileSecondary`,
   `EmergencyContactMobile`, and the family member `Telephone` field, mirroring whatever pattern the
   frontend enforces — this app already validates other fields both client- and server-side elsewhere
   (e.g. termination reason's min-length), so this isn't a new precedent, just closing a field this
   pattern was never applied to.

## Open questions

- [ ] **Exact accepted format/strictness.** The two existing placeholders in the app
      (`"0908881234"` and `"012 345 678"`) suggest local Cambodian mobile numbers, digits with
      optional spaces, no country code. But `mobile_secondary` and family-member `telephone` could
      plausibly be a foreign/expat number needing a `+` country code. Recommend a permissive pattern
      (digits, optional spaces/dashes, optional leading `+`, roughly 8-15 digits) rather than a
      strict Cambodia-only regex, so it doesn't reject legitimate numbers it wasn't designed for —
      confirm before picking the exact regex.
- [ ] **Existing bad data.** Given there's never been any validation, it's possible some already-saved
      records have non-numeric junk in these fields today. Worth a read-only audit query
      (`mobile_primary`/`mobile_secondary`/`emergency_contact_mobile`/family `telephone` not matching
      the new pattern) once the pattern is decided, to know if a data-cleanup pass is also needed —
      not assumed here, since it hasn't been checked yet.
