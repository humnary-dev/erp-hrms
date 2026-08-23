# Flutter ESS Mobile App — Implementation Plan

**Scope:** Employee Self-Service (MOD-07) as a native mobile app, built with Flutter.
**Source of truth for behavior/data:** [modules/MOD-07_ESS_SelfService.md](modules/MOD-07_ESS_SelfService.md) and [db-blueprint/08-ess.md](db-blueprint/08-ess.md) — this plan does not redefine business rules, only how they're built as a mobile client.
**Visual reference:** [wireframes/mod-07-ess.html](wireframes/mod-07-ess.html) + [wireframes/shared.css](wireframes/shared.css) (dark ERP theme) — ported to Flutter `ThemeData`, not copied 1:1 (mobile needs bottom-nav + card layouts instead of sidebar+table).
**Status:** Planning only. No code written yet — this is the brief for the implementation session.

---

## 1. Goals

- One codebase (Flutter) → Android + iOS, targeting factory-floor workers primarily on Android.
- Cover the EMPLOYEE role fully (§1.5, §2.1 of MOD-07). SUPERVISOR's team views (§2.2) are phase 2 — same app, role-gated, not a separate build.
- Works acceptably on flaky factory Wi-Fi: cache last-known dashboard/schedule/payslip list, queue leave submissions if offline.
- Indonesian-first UI (Bahasa Indonesia strings shown in the wireframe are the primary locale; English as secondary via Flutter l10n).

## 2. Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Language/SDK | Flutter (stable channel), Dart 3.x, null-safety | |
| State management | **Riverpod** (`flutter_riverpod` + `riverpod_generator`) | Testable, no BuildContext coupling, good for the many independent `/me/*` data streams |
| Routing | **go_router** | Deep-link support needed for push notifications (`ess_notifications.link`) |
| Networking | **dio** + `dio_cookie_manager`/interceptors | Interceptor chain for JWT attach, 401 refresh, retry |
| Local storage | `flutter_secure_storage` (JWT/refresh token), `drift` or `hive` (cached dashboard/schedule/payslip list for offline read) | Secure storage is non-negotiable for tokens per §8 security checklist |
| Biometric unlock | `local_auth` | MOD-07 §8: "Mobile app uses certificate pinning and biometric unlock" |
| Cert pinning | `dio` + `http_certificate_pinning` (or platform-native pinning via `network_security_config` / `NSPinnedDomains`) | Same requirement |
| Push notifications | `firebase_messaging` + `flutter_local_notifications` | MOD-07 §5.5 — FCM is the specified channel |
| PDF viewing | `printing` / `pdfx` for in-app payslip PDF preview (pre-signed URL, §8: 60s expiry — fetch-and-display, don't cache the PDF bytes) | |
| Forms | `reactive_forms` or plain `Form` + Riverpod controllers (start plain, only add a forms package if leave-form validation gets unwieldy) | |
| l10n | `flutter_localizations` + `intl`, ARB files (`id.arb` default, `en.arb`) | |
| Charts (attendance bar, leave balance ring) | `fl_chart` | Matches the progress-bar/stat-card look in the wireframe |

## 3. Architecture

Feature-first, thin layers per feature (not a heavyweight clean-architecture split — this app is read-mostly with a handful of writes, over-layering it isn't worth the ceremony):

```
lib/
  app/
    app.dart                 # MaterialApp.router, theme, locale setup
    router.dart               # go_router config + deep link handling
    theme/
      colors.dart              # tokens ported from shared.css (see §6)
      theme.dart                # ThemeData (dark + light)
  core/
    network/
      api_client.dart           # dio instance, interceptors (auth, retry, pinning)
      auth_interceptor.dart
    storage/
      secure_storage.dart        # token storage
      local_cache.dart            # drift/hive cache for offline reads
    auth/
      auth_repository.dart
      biometric_gate.dart
    push/
      push_service.dart           # FCM token registration, foreground/background handlers, deep link routing
  features/
    dashboard/
      data/    (dashboard_repository.dart, dashboard_dto.dart)
      domain/  (dashboard.dart — plain model)
      presentation/ (dashboard_screen.dart, widgets/, dashboard_providers.dart)
    schedule/
    attendance/
    payslips/
    leave/
      presentation/ (leave_balance_screen.dart, leave_form_screen.dart, leave_history_screen.dart)
    profile/
    notifications/
    swaps/                      # shift swap request/accept
    team/                        # phase 2: supervisor leave queue / attendance / schedule
  shared/
    widgets/                    # StatCard, BadgeChip, SectionPanel, EmptyState, ScheduleWeekStrip
    l10n/
main.dart
```

Each `features/*/data/*_repository.dart` talks to exactly the `/me/...` (or `/team/...`) endpoints listed in MOD-07 §4.2 — no new endpoints invented here.

## 4. Navigation / IA

Bottom nav bar (4–5 items, matching MOD-07 §2.1's top-level sections), not a sidebar (mobile, not desktop):

```
[ Home ]  [ Jadwal ]  [ Cuti ]  [ Slip Gaji ]  [ Profil ]
```

- **Home** → Dashboard screen (today's shift/clock-in card, leave balance cards, payslip teaser, notification feed) — `GET /me/dashboard`
- **Jadwal (Schedule)** → week roster view + "Tukar Shift" (shift swap) entry point — `GET /me/schedule`, swap flows under `/me/swaps`
- **Cuti (Leave)** → tabs: Balance | Apply | History — `GET /me/leave/balance`, `POST /me/leave`, `GET /me/leave/history`, `DELETE /me/leave/:id`
- **Slip Gaji (Payslips)** → list + detail + PDF viewer — `GET /me/payslips`, `/me/payslips/:period`, `/me/payslips/:period/pdf`
- **Profil (Profile)** → read-only info + "Ajukan Perubahan Kontak" (profile edit request) + documents + certs — `GET /me/profile`, `POST /me/profile/edit-request`, `GET /me/certs`

Notification bell lives in the AppBar on every tab (not its own nav slot) — badge count from `GET /me/notifications` (unread), tapping opens a notification list sheet; each item's `link` deep-links via go_router into the relevant tab/screen (`PAYSLIP_READY` → Payslips detail, `LEAVE_APPROVED/REJECTED` → Leave history, `CERT_EXPIRING` → Profile certs section, `SHIFT_CHANGED` → Schedule, `ANOMALY_FLAGGED` → Attendance).

Attendance is reached from Home (attendance-rate card → full attendance screen) rather than its own bottom-nav slot, since MOD-07's IA nests it under dashboard, not as a top-level item.

**Phase 2 — Supervisor mode:** if `role == SUPERVISOR`, an additional "Tim" (Team) tab appears (5th slot or overflow), routing to `features/team/` screens (leave queue, team attendance, team schedule — all read from `/team/*`). Gate this with a Riverpod provider reading the decoded JWT role claim, not a build flavor — same binary, role-driven UI.

## 5. Theming

Port `shared.css` tokens directly into a Dart `AppColors` class + `ColorScheme`:

| Token | Hex | Flutter role |
|---|---|---|
| `--bg` | `#0F172A` | `scaffoldBackgroundColor` |
| `--surface` | `#1E293B` | Card/AppBar background |
| `--surface-2` | `#273449` | Secondary surface (list item hover-equivalent = pressed state) |
| `--surface-3` | `#334155` | Input fill |
| `--border` | `#334155` | Divider/outline |
| `--text-primary` | `#F1F5F9` | Primary text |
| `--text-secondary` | `#94A3B8` | Secondary text |
| `--text-muted` | `#64748B` | Hint/disabled text |
| `--accent` | `#38BDF8` | `ColorScheme.primary` |
| `--success` | `#22C55E` | Success/approved badges |
| `--warning` | `#F59E0B` | Pending/OT badges |
| `--danger` | `#EF4444` | Rejected/expired/deduction badges |
| `--info` | `#818CF8` | Info badges |

Default to **dark theme** (matches the existing ERP design system and factory-floor low-light use); ship a light theme too since mobile OS-level theme switching is a baseline expectation, but dark is the primary design target — don't design light-first and retrofit dark.

Reuse the wireframe's visual vocabulary as Flutter widgets: `StatCard` (label/value/delta), `BadgeChip` (dot + label, colored by status), `SectionPanel` (header + body card) — these three widgets alone cover most of the dashboard/leave/payslip screens.

## 6. Auth & Security (maps to MOD-07 §8)

- Login issues JWT; store in `flutter_secure_storage` (Keychain/Keystore-backed), never in plain SharedPreferences.
- Session token expiry: 8h for EMPLOYEE — on 401, attempt silent refresh once, else force re-login.
- Biometric unlock (`local_auth`) gates app resume from background after N minutes idle, not just cold start.
- Certificate pinning on the `dio` client for the API host.
- No `:employeeId` params anywhere in the app's API calls — always hit `/me/...`; this is enforced server-side per MOD-07 but the client shouldn't construct or store any other employee's ID either.
- Payslip PDF: fetch the pre-signed URL just-in-time and open it directly (webview/`pdfx`), don't persist the PDF to device storage — the 60s URL expiry (§8) means caching it defeats the point.
- Mask bank account / NPWP client-side too even though the API should already mask — defense in depth, last-4-digits only.
- Push notification payloads: never render salary figures even if a body field somehow contains one (§8) — treat push body as display-only, re-fetch detail from the API on tap rather than trusting the payload for anything sensitive.

## 7. Offline / Caching Strategy

Read-mostly screens get a cache-then-network pattern:
- Dashboard, Schedule, Payslip list, Leave balance → cached in `drift`/`hive`, shown immediately on open, refreshed in background, UI updates when fresh data lands.
- Leave application submission: if offline, queue locally (single pending-submission slot is enough — MOD-07 doesn't need multi-item offline queues) and show a clear "will submit when back online" state; sync on connectivity regain (`connectivity_plus`).
- Never cache: payslip PDF bytes, full profile PII beyond what's already shown, notification bodies with any sensitive content.

## 8. Localization

- `id.arb` as the default/source-of-truth (the wireframe strings are already Bahasa Indonesia — e.g. "Ajukan Cuti", "Sisa Cuti", "Slip Gaji").
- `en.arb` as secondary.
- Leave type names, status labels, date formats all through `intl` — no hardcoded English fallback strings scattered in widgets.

## 9. Testing

- Widget tests for the three shared components (StatCard, BadgeChip, SectionPanel) and the leave application form (balance check, date overlap warning display — logic itself is server-validated, client just needs to surface it correctly).
- Repository-layer unit tests with a mocked `dio` (via `dio`'s adapter mocking) for each `features/*/data/*_repository.dart`.
- One integration test for the auth flow (login → biometric gate → dashboard load) and one for leave submission end-to-end against a mock server.
- No golden/pixel tests needed at this stage — theme is still settling.

## 10. Phased Build Plan (for the future implementation session)

**Phase 0 — Scaffold**
`flutter create`, folder structure above, theme/colors ported, go_router skeleton with placeholder screens, dio client + secure storage wiring, mock auth (hardcoded token) to unblock UI work before backend is ready.

**Phase 1 — Core employee flows**
Dashboard, Schedule (read-only week view), Payslips (list + detail + PDF), Leave (balance + apply + history) — the screens in MOD-07 §6.1–6.4, wired to real `/me/...` endpoints.

**Phase 2 — Profile, notifications, polish**
Profile screen + edit-request flow, documents/certs list, notification center + deep linking, push notification integration (FCM), offline caching for dashboard/schedule/payslips.

**Phase 3 — Shift swap + biometric/security hardening**
Swap request/accept flow, biometric unlock, cert pinning, secure storage audit against §8 checklist item-by-item.

**Phase 4 — Supervisor mode**
Team tab: leave queue (approve/reject), team attendance, team schedule (read-only) — role-gated in the same binary.

**Phase 5 — Release prep**
Android signing/Play Store listing, iOS provisioning/App Store listing, crash reporting (Firebase Crashlytics), staged rollout plan.

---

*This plan complements, and does not replace, [modules/MOD-07_ESS_SelfService.md](modules/MOD-07_ESS_SelfService.md) (business rules, API contract, DB schema) and [db-blueprint/08-ess.md](db-blueprint/08-ess.md) (schema detail). Implementation should treat those as the contract and this file as the mobile-specific execution plan.*
