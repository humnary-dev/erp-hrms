# Global Search — Add Training Programmes & Training Sessions

**Source:** Conversation request, 2026-08-29. User asked to add "programme and training into global search" — i.e. Training Programmes and Training (sessions) are currently unsearchable from the top Global Search box (`frontend/src/components/layout/GlobalSearch.tsx`), unlike Departments/Plants/Positions/etc. which already got wired in per [[GlobalSearch_CoreShared_RecordLevel_Integration_backend_frontend]].

**Status:** Done

---

## What exists already (no backend work needed)

- `GET /training/programmes` — `fetchTrainingProgrammes()` (`frontend/src/lib/api/training.ts`), hook `useTrainingProgrammesQuery()` (`frontend/src/hooks/useTraining.ts:38`). Returns `TrainingProgrammeDTO { id, name, category?, is_active? }`.
- `GET /training/sessions` — `fetchTrainingSessions(query)`, hook `useTrainingSessionsQuery(query)` (`useTraining.ts:88`). Returns `TrainingSessionListItemDTO { id, session_date, programme?, location?, trainer?, description?, status, participant_count, created_at? }`.
- Training board page lives at `/workforce/training` (`frontend/src/app/(dashboard)/workforce/training/page.tsx` → `TrainingBoard.tsx`).

Both are real, live, paginated/queryable endpoints — same shape as the "already live" entities in Macro Task 2 of the Core-Shared doc, so this should be a small, self-contained addition to `GlobalSearch.tsx`.

---

## Open question — resolve before wiring

**Deep-link target.** `TrainingBoard.tsx` currently has **no `useSearchParams`/URL-param handling at all** — every modal (`editingSession`, `attendanceSession`, `isProgrammeSettingsOpen`, etc.) is local `useState`, unlike `/core-shared` which already reads `?entity=&recordId=` on mount (Macro Task 1 of the linked doc). Before adding search results that route to `/workforce/training?...`, decide:
- What should clicking a **Training Programme** result do? Options: open `TrainingProgrammeSettingsModal` pre-filtered/highlighted to that programme, or just filter the board's `programmeId` state via a query param the page reads on mount.
- What should clicking a **Training Session** result do? Likely open `TrainingSessionEditModal` or `TrainingSessionAttendanceModal` for that session, or simply filter the board to that session's date/programme.
- Recommend following the same pattern as `/core-shared`: add a `useEffect` in `TrainingBoard.tsx` (or the `page.tsx` wrapper) that reads `?programmeId=`/`?sessionId=` and opens the corresponding modal / sets the corresponding filter state on mount — mirrors Macro Task 1 exactly, just for a new page instead of `/core-shared`.

**Resolution:** Programme results filter the board via `?programmeId=`. Session results open the edit modal (SCHEDULED) or attendance modal (COMPLETED) via `?sessionId=`, with programme filter applied when known.

---

## Task Breakdown

1. **Deep-link plumbing** (resolves Open Question above) — add `?programmeId=`/`?sessionId=` handling to `TrainingBoard.tsx` so a search result can land on the right modal/filter, not just the bare `/workforce/training` list.
2. **Wire Training Programmes into `GlobalSearch.tsx`:**
   - Add `useTrainingProgrammesQuery()` call alongside the existing `positions`/`grades`/`skills` queries.
   - New result category — reuse `"Master Data"` or add a distinct `"Training"` category (need a new badge color + icon, e.g. `GraduationCap` from `lucide-react`; pick one not already used in `getCategoryBadgeClass`).
   - Match on `name` (and `category` if set) against the debounced query, same pattern as positions/grades/skills (`GlobalSearch.tsx:290-324`).
   - `action()` → `router.push('/workforce/training?programmeId=${prog.id}')`.
3. **Wire Training Sessions into `GlobalSearch.tsx`:**
   - Add `useTrainingSessionsQuery({...})` (decide: unfiltered recent sessions, or pass the debounced query as `search` if the backend query param supports free-text — check `TrainingSessionListQuery` in `types.ts` for a `search` field before assuming one exists).
   - Match on `programme?.name`, `location`, `trainer`, `description`, `status`.
   - Subtitle should surface something useful at a glance, e.g. `${session_date} • ${status} • ${participant_count} participants`.
   - `action()` → `router.push('/workforce/training?sessionId=${session.id}')`.
4. Add both new query results to the `useMemo` dependency array (`GlobalSearch.tsx:388-401`) alongside the existing entities.
5. Update the search input's placeholder text (`GlobalSearch.tsx:461`, currently lists "employee ... dept, plant, policy") to mention training/programme so the affordance is discoverable.
6. Decide whether Training Sessions should be capped/limited given they can grow large over time (unlike Programmes, which are a small fixed catalog) — likely cap to a handful of most-recent/upcoming sessions rather than fetching the full unbounded list on every keystroke, matching the "watch for request fan-out" caution already noted in the Core-Shared doc's Macro Task 2.

---

## Explicitly Not Changing
- No backend changes — both list endpoints already exist and are RBAC-wired.
- Not touching `TrainingProgrammeSettingsModal`/`TrainingSessionEditModal` internals beyond making them openable via a URL param, per the deep-link task above.
