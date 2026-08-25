# Field Validation Audit — Where Format Validation Is Missing, Inconsistent, or Half-Built

**Source:** User, 2026-08-25, follow-up to [[Telephone_Field_Format_Validation_backend_frontend]]:
"can help me to find our project field should have validation? I want to set standard before remake
the same mistake again." Task file only — no code changed yet. The resulting standard itself is
saved separately as a memory (see `field-validation-standard` — not a code file) so it gets applied
proactively in future work, not just referenced from this one audit.

**Status:** Done — Added `nssf-id-length`, `bank-account`, `swift-code` custom rules in `backend/utility/validate/rules.go`, registered rules at boot, tagged all relevant backend DTO request structs with `min:0`, `min:0|max:100`, `max-length`, `bank-account`, `swift-code`, `nssf-id-length`, and verified with unit/integration tests.

---

## Method

Grepped every backend request DTO (`backend/api/v1/**/*.go`) for field names matching known
format-sensitive categories (phone, email, national ID, NSSF, bank account, SWIFT, TIN/registration,
currency/wage/bonus amounts, percentages, codes), and checked each for a `v:` validator tag beyond
bare `required`. This is not exhaustive — it's a targeted sweep by field-name pattern, not a read of
every single field in every struct — but it surfaces the real, concrete gaps below plus two positive
examples worth copying.

## The good news: two fields already do this right — copy these, don't reinvent

- **Email** (`api/v1/auth/auth.go:13,34`): `v:"required|email"` — GoFrame's built-in `email` rule.
  Simple, correct, no gaps found.
- **National ID** (`api/v1/workforce/employees.go:151`): `v:"required|national-id-length"` — a
  **custom, tenant-configurable** rule (`backend/utility/validate/rules.go:23,30-42`,
  `nationalIDLengthRule`), reading `profile_setting.national_id_length_restriction` per tenant rather
  than a hardcoded length. Registered once at boot (`internal/boot/infra.go:39`), referenced by name
  in the struct tag. **This is the model to copy** for any other tenant-configurable format
  constraint — see the NSSF gap right below, which is the clearest case of a field that should
  already be using this exact pattern and isn't.

## Concrete gaps found

### 1. Phone/mobile/telephone — zero validation anywhere
Already fully cataloged in [[Telephone_Field_Format_Validation_backend_frontend]] (the task that
prompted this audit) — `mobile_primary`, `mobile_secondary`, `emergency_contact_mobile`, family
member `telephone`. Not repeating the detail here; listed so this doc is a complete picture of the
same underlying problem class.

### 2. NSSF number — the setting exists, the validation was never wired to it
`profile_setting.nssf_id_length_restriction` (`api/v1/settings/settings.go:431,444`) is a real,
tenant-configurable setting — the *exact* sibling of `national_id_length_restriction`, which *does*
enforce via `national-id-length`. But `NssfNo` (`api/v1/workforce/employees.go:34,71,221`) has **no
`v:` tag at all** in any of the three structs it appears in. This is the single clearest example in
this audit of a half-finished feature: someone built the tenant setting, never wired the rule. Fix:
add an `nssf-id-length` custom rule mirroring `nationalIDLengthRule` exactly, register it alongside
the other two in `RegisterRules()`, tag `NssfNo` with it.

### 3. Bank account number — only `required`, no length/format check
`AccountNo` (`api/v1/workforce/position_compensation.go:258`): `v:"required"` only. This is payroll
routing data — a malformed account number doesn't just look wrong, it can mean a wage payment goes
nowhere or somewhere unintended. Needs at minimum a length/charset check; whether it should be a
tenant-configurable length (bank-account-number lengths vary by country/bank) or a looser
"digits only, N-20 characters" pattern is a real decision, not assumed here.

### 4. SWIFT code — no validation at all
`SwiftCode` (`position_compensation.go:240,260`): no `v:` tag. Real SWIFT/BIC codes have a fixed,
checkable shape (8 or 11 characters, first 4 letters = bank code, next 2 = ISO country code, etc.) —
currently anything goes, including empty-but-present garbage.

### 5. TIN / business registration number — no validation
`Tin`, `RegistrationNo` (`api/v1/workforce/plant_registration.go:36-37,59-60`): no `v:` tags. These
feed directly into the Labor Ministry/NSSF report templates from
[[Report_Templates_ID_Card_Labor_Ministry_NSSF_ODT_backend_frontend]] — a malformed TIN silently
propagates into a government-facing document.

### 6. Currency/wage/bonus amounts — inconsistent, some accept negative numbers
Some amount fields already do this right: `TransportationAmount` (`plant_transportation_allowance.go:45`,
`v:"required|min:0"`), `ExchangeRate` (`plant_payroll_currency.go:49`, `v:"required|min:0.0001"`),
`StartAmount` in one of its two struct occurrences (`settings.go:156,168` has `min:0`; `:139` doesn't).
But several clearly-input amount fields have **no bound at all**, meaning a negative wage/bonus is
currently accepted by validation (whatever stops it, if anything, would be deeper business logic, not
the request boundary): `BasicSalary` (`position_compensation.go:90`), `PositionBonus`/`SkillBonus`
(`:51-52`), `DefaultPositionBonus`/`DefaultSkillBonus` (`:484,533`), `NewBasicSalary`
(`api/v1/workforce/contract_evaluations.go:175` — this is `BatchRenewItemReq.NewBasicSalary`, from
this session's own batch-renew fix earlier today). Not a full list — a representative sample showing
the inconsistency; every currency-shaped input field should get a `min:0` sweep.

### 7. Percentage fields — good pattern exists, only checked in 2 places
`RateByPercentage` has `v:"required|min:0|max:100"` in two of its three occurrences
(`settings.go:157,169`) but not the third (`:140`, likely a response/read struct rather than input —
worth confirming, not assumed here). The `min:0|max:100` pattern itself is correct and should be the
standard for any percentage-shaped input field project-wide; this audit only checked fields literally
named `*percent*` — there may be other percentage-shaped fields (rates, ratios) under different names
not caught by this sweep.

### Positive/already-fine, checked and not a gap
`BadgeNo` (`employees.go:145`): `v:"required|length:1,8"` — correct, fixed-length constraint, no
issue. Listed so it's clear this one was checked, not missed.

## What "set a standard" means going forward

Saved as a memory (`field-validation-standard`) rather than only in this file, since it's meant to be
applied automatically on any future DTO field, not re-discovered per task. Summary (full version in
the memory):
- Any field with a real-world shape (phone, ID number, bank/SWIFT code, TIN, email, URL) gets a
  format constraint, not just `required`.
- If the constraint is tenant-configurable (a length that varies by tenant/country), follow
  `national-id-length`'s pattern exactly: a `profile_setting` column + a custom `gvalid.RegisterRule`
  in `utility/validate/rules.go`, not a hardcoded regex.
- Any currency/wage/amount field gets `min:0` (or a tighter bound if negative is truly never valid
  for that field).
- Any percentage field gets `min:0|max:100`.
- This is a request-boundary (`v:` tag) concern first — client-side mirroring (as in the sibling
  telephone task) is a UX improvement on top, not a substitute for it.
