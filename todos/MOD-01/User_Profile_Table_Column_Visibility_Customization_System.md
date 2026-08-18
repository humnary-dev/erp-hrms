# User Profile Table Column Visibility & Customization System

Specification and task breakdown for enabling user-customizable table column visibility modal, with persistence to the backend user profile / user table settings.

---

## 1. Requirements

1. **Database Schema**:
   - Migration `000063_user_table_column_settings.up.sql` creating `tbl_user_table_setting`:
     - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
     - `tenant_id UUID NOT NULL REFERENCES tenants(id)`
     - `user_id UUID NOT NULL REFERENCES users(id)`
     - `table_key VARCHAR(60) NOT NULL` (e.g. `workforce_table`, `contracts_table`)
     - `visible_columns JSONB NOT NULL DEFAULT '[]'`
     - `hidden_columns JSONB NOT NULL DEFAULT '[]'`
     - `column_order JSONB NOT NULL DEFAULT '[]'`
     - `page_size INT NOT NULL DEFAULT 50`
     - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
     - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
     - `UNIQUE(tenant_id, user_id, table_key)`

2. **Backend API (Go / GoFrame)**:
   - `GET /api/v1/workforce/user-settings/table-columns` (query param: `table_key`) -> returns saved column visibility state.
   - `PUT /api/v1/workforce/user-settings/table-columns` (body: `table_key`, `visible_columns`, `hidden_columns`, `column_order`, `page_size`) -> upserts user table preferences.
   - `DELETE /api/v1/workforce/user-settings/table-columns` (query param: `table_key`) -> resets to default.
   - RBAC rules for all logged-in roles.

3. **Frontend (Next.js / React / TanStack Table)**:
   - TypeScript DTOs in `types.ts` and query keys in `queryKeys.ts`.
   - API client in `userSettings.ts` and React Query hooks in `useUserSettings.ts`.
   - Component `TableColumnCustomizerModal.tsx` (or `ColumnVisibilityModal.tsx`):
     - Interactive modal list of columns with toggle switches/checkboxes.
     - Search filter, "Select All", "Deselect All", "Reset to System Default".
     - "Save & Sync to Profile" button with visual indicator.
   - Integration with `WorkforceTable.tsx`:
     - Seamlessly reads initial visibility from backend query.
     - Updates visibility instantly in local TanStack state and syncs to backend profile.

---

## 2. Micro-Tasks Breakdown

- [x] **Task 1 (Backend)**: Migration `000063_user_table_column_settings.up.sql` & `.down.sql`.
- [x] **Task 2 (Backend)**: API DTOs in `backend/api/v1/workforce/user_settings.go`.
- [x] **Task 3 (Backend)**: Logic & Controller implementation in `backend/internal/logic/workforce/` & `backend/internal/controller/workforce/`.
- [x] **Task 4 (Backend)**: RBAC & route registration in `backend/internal/consts/rbac.go`.
- [x] **Task 5 (Frontend Scaffolding)**: Scaffold DTOs, API client, hooks, and Modal component via `deep-gemma`.
- [x] **Task 6 (Frontend Review & Integration)**: Review deep-gemma output line-by-line, fix imports/types, and wire into `WorkforceTable.tsx`.
- [x] **Task 7 (Verification & Refresh)**: Run `go test`, `go build`, `npx tsc --noEmit`, `npm run lint`, git commit, and `bash restart.sh`.
