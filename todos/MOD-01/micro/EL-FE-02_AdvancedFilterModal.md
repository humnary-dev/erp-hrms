# EL-FE-02 — AdvancedFilterModal: New Modal Component
**Status:** [ ] TODO  
**File:** `frontend/src/components/workforce/modals/AdvancedFilterModal.tsx` [NEW FILE]

---

## Background

The current toolbar has a plain `<select>` for department filtering and a status dropdown.
We are replacing the department `<select>` with a "Filter" button that opens this modal.

This modal handles: Sex, Age Bucket, Nationality, Bank Status, NSSF Status.
The department/line treeview is a separate component handled in EL-FE-04.

## Component Spec

### Import Pattern (follow TerminateModal.tsx exactly)
```typescript
"use client";

import React from "react";
import { X, Filter, RotateCcw } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useNationalitiesQuery } from "@/hooks/useEmployees";
```

### Props: None (reads all state from useWorkforceStore)

### Early Return Guard (exact TerminateModal.tsx pattern)
```typescript
const { isFilterModalOpen } = useWorkforceStore();
if (!isFilterModalOpen) return null;
```

### Structure

The modal is a **full-overlay** (fixed, inset-0, z-50 backdrop) with a centered panel.
- Panel width: `max-w-lg w-full`
- Header: title "Advanced Filters", X close button
- Body: form fields in a 2-column grid
- Footer: "Reset All" button (ghost/danger style) + "Apply" button (theme primary)

### Form Fields (read/write Zustand state directly — NO local state copies)

**Sex**  
Radio group or segmented control with 3 options: ALL | Male | Female | Other  
Zustand: `sexFilter` / `setSexFilter` — values: `"ALL"`, `"MALE"`, `"FEMALE"`, `"OTHER"`

**Age Bucket**  
Radio group with 5 options: All | 20-30 | 31-40 | 41-50 | 51+  
Zustand: `ageBucketFilter` / `setAgeBucketFilter` — values: `"ALL"`, `"20-30"`, `"31-40"`, `"41-50"`, `"51+"`

**Nationality**  
`<select>` dropdown — use `useNationalitiesQuery()` for options.  
First option: `<option value="ALL">All Nationalities</option>`  
Then map `nationalities` array as `<option key={n.id} value={n.id}>{n.name}</option>`  
Zustand: `nationalityFilter` / `setNationalityFilter`

**Bank Account Status**  
3-option segmented/radio: All | Has Account | Not Yet  
Zustand: `bankStatusFilter` / `setBankStatusFilter` — values: `"ALL"`, `"HAS"`, `"NOT_YET"`

**NSSF Status**  
3-option segmented/radio: All | Has NSSF | Not Yet  
Zustand: `nssfStatusFilter` / `setNssfStatusFilter` — values: `"ALL"`, `"HAS"`, `"NOT_YET"`

### Buttons
- **Reset All**: calls `setSexFilter("ALL")`, `setAgeBucketFilter("ALL")`, `setNationalityFilter("ALL")`, `setBankStatusFilter("ALL")`, `setNssfStatusFilter("ALL")` — does NOT close modal
- **Close (X)**: calls `setFilterModalOpen(false)` 
- **Apply**: calls `setFilterModalOpen(false)` (filters are live — they already reflect in query via WorkforceTable)

### Styling
- Use `useThemeConfig().themeConfig` for `ringFocus`, `bgButton`, `bgButtonHover`, `textAccent`, `borderAccent`, `bgSoft`
- Dark mode: `dark:bg-slate-900`, `dark:border-slate-700`, `dark:text-slate-200`
- Overlay: `fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm`
- Panel: `bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl`

### Segmented Control Helper
Build a reusable local helper (inside same file, not exported) called `SegmentedRadio`:
```typescript
function SegmentedRadio<T extends string>({
  options, // { label: string; value: T }[]
  value,
  onChange,
  themeConfig,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
  themeConfig: ReturnType<typeof useThemeConfig>["themeConfig"];
}) { ... }
```
Render as a row of small pill buttons. Active pill: `themeConfig.bgButton` text-white. Inactive: slate ghost style.

## STRICT RULES
- NO `useState` for filter values — read/write Zustand directly.
- NO `useEffect` anywhere.
- All filter changes are IMMEDIATE (no "Apply" delay) — the Apply button only closes the modal.
- Use `useNationalitiesQuery()` from `@/hooks/useEmployees` — do NOT create a new hook.
- No `any` types.

## Verify
Run `npx tsc --noEmit` from `frontend/` → 0 errors.

**[x] DONE when:** Component file exists, TypeScript check passes.
