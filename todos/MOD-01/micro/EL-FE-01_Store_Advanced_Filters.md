# EL-FE-01 — Zustand Store: Advanced Filter Fields & Modal State
**Status:** [ ] TODO  
**File:** `frontend/src/store/useWorkforceStore.ts`

---

## Background
The current store (`useWorkforceStore.ts`) has `statusFilter`, `deptFilter`, and various modal booleans.
We need to add: filter modal state, sex/age/nationality/bank/NSSF filter fields, and multi-select dept/line treeview state.

## Changes Required

### Step 1 — Add to WorkforceState interface (after `deptFilter: string;`)

```typescript
  // Advanced Filter Modal
  isFilterModalOpen: boolean;
  setFilterModalOpen: (open: boolean) => void;

  // Advanced filter fields
  sexFilter: "ALL" | "MALE" | "FEMALE" | "OTHER";
  setSexFilter: (sex: "ALL" | "MALE" | "FEMALE" | "OTHER") => void;

  ageBucketFilter: "ALL" | "20-30" | "31-40" | "41-50" | "51+";
  setAgeBucketFilter: (bucket: "ALL" | "20-30" | "31-40" | "41-50" | "51+") => void;

  nationalityFilter: string; // nationality_id UUID or "ALL"
  setNationalityFilter: (id: string) => void;

  bankStatusFilter: "ALL" | "HAS" | "NOT_YET";
  setBankStatusFilter: (status: "ALL" | "HAS" | "NOT_YET") => void;

  nssfStatusFilter: "ALL" | "HAS" | "NOT_YET";
  setNssfStatusFilter: (status: "ALL" | "HAS" | "NOT_YET") => void;

  // Treeview multi-select state (empty Set = show all)
  selectedDeptIds: Set<string>;
  setSelectedDeptIds: (ids: Set<string>) => void;
  toggleSelectedDeptId: (id: string) => void;

  selectedLineIds: Set<string>;
  setSelectedLineIds: (ids: Set<string>) => void;
  toggleSelectedLineId: (id: string) => void;
```

### Step 2 — Add initial values in create() (after `deptFilter: "ALL"`)

```typescript
      isFilterModalOpen: false,
      sexFilter: "ALL",
      ageBucketFilter: "ALL",
      nationalityFilter: "ALL",
      bankStatusFilter: "ALL",
      nssfStatusFilter: "ALL",
      selectedDeptIds: new Set<string>(),
      selectedLineIds: new Set<string>(),
```

### Step 3 — Add setters in create() (after `setDeptFilter: (dept) => set({ deptFilter: dept }),`)

```typescript
      setFilterModalOpen: (open) => set({ isFilterModalOpen: open }),
      setSexFilter: (sex) => set({ sexFilter: sex }),
      setAgeBucketFilter: (bucket) => set({ ageBucketFilter: bucket }),
      setNationalityFilter: (id) => set({ nationalityFilter: id }),
      setBankStatusFilter: (status) => set({ bankStatusFilter: status }),
      setNssfStatusFilter: (status) => set({ nssfStatusFilter: status }),
      setSelectedDeptIds: (ids) => set({ selectedDeptIds: ids }),
      toggleSelectedDeptId: (id) =>
        set((state) => {
          const next = new Set(state.selectedDeptIds);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return { selectedDeptIds: next };
        }),
      setSelectedLineIds: (ids) => set({ selectedLineIds: ids }),
      toggleSelectedLineId: (id) =>
        set((state) => {
          const next = new Set(state.selectedLineIds);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return { selectedLineIds: next };
        }),
```

## STRICT RULES
- Do NOT add any new fields to `partialize` (filters must reset on reload).
- Do NOT remove or modify any existing fields or setters.
- Do NOT use `useEffect` anywhere.
- Keep all TypeScript strict — no `any`.

## Verify
Run from `frontend/` directory: `npx tsc --noEmit` → must be 0 errors.

**[x] DONE when:** TypeScript check passes with 0 errors.
