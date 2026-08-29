import { create } from "zustand";
import { persist } from "zustand/middleware";
import { EmployeeStatus } from "@/types/workforce";
import { ThemeColor } from "@/lib/theme";

export type ThemeMode = "dark" | "light";
export type Locale = "en" | "km" | "zh";

// Must match the `name` passed to `persist()` below, and the key the pre-hydration script in
// src/app/layout.tsx reads. Read synchronously here (not just via zustand's `persist` rehydration,
// which defers a tick via a thenable) so `theme`/`mode` are already correct on the very first
// client render — otherwise components that pick Tailwind classes from `THEME_CONFIGS[theme]`
// (rather than a CSS `dark:` variant) briefly render the "blue"/"dark" defaults before persist
// catches up, a small flash independent of the <html> class fix in layout.tsx.
const THEME_STORAGE_KEY = "hrms-theme-storage";

const DEFAULT_THEME_STATE: { theme: ThemeColor; mode: ThemeMode } = { theme: "blue", mode: "dark" };

// Locale storage lives in its own key so it can be read by the pre-hydration script in
// layout.tsx and by the NEXT_LOCALE cookie sync in LocaleProvider, independently of theme state.
// Locale is persisted alongside theme in the same zustand persist key (hrms-theme-storage),
// so the pre-hydration script in layout.tsx can read it synchronously. readPersistedLocale()
// reads from that same key to avoid a separate storage key going out of sync.
const DEFAULT_LOCALE: Locale = "en";

// DO NOT stub this out to DEFAULT_THEME_STATE — it must actually read localStorage. A prior
// "fix" replaced this with a hardcoded return, which silently forced dark mode for every user
// regardless of their saved preference. Keep in sync with the pre-hydration script in
// src/app/layout.tsx.
function readPersistedThemeState(): { theme: ThemeColor; mode: ThemeMode } {
  if (typeof window === "undefined") return DEFAULT_THEME_STATE;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_STATE;
    const { state } = JSON.parse(raw);
    return {
      theme: state?.theme ?? DEFAULT_THEME_STATE.theme,
      mode: state?.mode ?? DEFAULT_THEME_STATE.mode,
    };
  } catch {
    return DEFAULT_THEME_STATE;
  }
}

function readPersistedLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCALE;
    const { state } = JSON.parse(raw);
    const locale = state?.locale;
    if (locale === "en" || locale === "km" || locale === "zh") return locale;
    return DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

interface WorkforceState {
  selectedRowIds: Set<string>;

  // Theme & Layout state
  theme: ThemeColor;
  mode: ThemeMode;
  locale: Locale;
  isSidebarCollapsed: boolean;
  setTheme: (theme: ThemeColor) => void;
  setMode: (mode: ThemeMode) => void;
  setLocale: (locale: Locale) => void;
  toggleMode: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;

  // Search & Filter State
  searchQuery: string;
  statusFilter: EmployeeStatus | "ALL";
  deptFilter: string;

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

  joinedFilter: "ALL" | "this_month" | "last_month" | "last_5_days" | "last_10_days";
  setJoinedFilter: (bucket: "ALL" | "this_month" | "last_month" | "last_5_days" | "last_10_days") => void;

  // Treeview multi-select (empty Set = show all)
  selectedDeptIds: Set<string>;
  setSelectedDeptIds: (ids: Set<string>) => void;
  toggleSelectedDeptId: (id: string) => void;

  selectedLineIds: Set<string>;
  setSelectedLineIds: (ids: Set<string>) => void;
  toggleSelectedLineId: (id: string) => void;

  // Modals & Auxiliary States
  isAddModalOpen: boolean;
  isBulkImportOpen: boolean;
  isAuditDrawerOpen: boolean;
  isUnmaskPiiAllowed: boolean;
  isPaymentSettingsOpen: boolean;
  isPolicySettingsOpen: boolean;
  policySettingsInitialSection?: string;
  policySettingsGroup?: "payroll" | "payment";
  isErasureModalOpen: boolean;
  isTerminateModalOpen: boolean;
  isReinstateModalOpen: boolean;
  isDuplicateQueueOpen: boolean;
  isColumnCustomizerOpen: boolean;

  // Training wizard cross-page intent (not persisted)
  trainingWizardOpen: boolean;
  trainingWizardPresetEmployeeIds: string[];

  // Actions
  setSelectedRowIds: (ids: Set<string>) => void;
  toggleRowSelection: (id: string) => void;
  selectAllRows: (ids: string[]) => void;
  clearRowSelection: () => void;

  setSearchQuery: (query: string) => void;
  setStatusFilter: (status: EmployeeStatus | "ALL") => void;
  setDeptFilter: (dept: string) => void;

  setIsAddModalOpen: (open: boolean) => void;
  setIsBulkImportOpen: (open: boolean) => void;
  setIsAuditDrawerOpen: (open: boolean) => void;
  setAuditLogOpen: (open: boolean) => void;
  setIsUnmaskPiiAllowed: (allowed: boolean) => void;
  setPaymentSettingsOpen: (open: boolean) => void;
  setPolicySettingsOpen: (open: boolean, initialSection?: string, group?: "payroll" | "payment") => void;
  setErasureModalOpen: (open: boolean) => void;
  setTerminateModalOpen: (open: boolean) => void;
  setReinstateModalOpen: (open: boolean) => void;
  setDuplicateQueueOpen: (open: boolean) => void;
  setColumnCustomizerOpen: (open: boolean) => void;
  openTrainingWizardWithPreset: (employeeIds: string[]) => void;
  clearTrainingWizardIntent: () => void;
}

export const useWorkforceStore = create<WorkforceState>()(
  persist(
    (set) => ({
      selectedRowIds: new Set<string>(),

      ...readPersistedThemeState(),
      locale: readPersistedLocale(),
      isSidebarCollapsed: false,
      setTheme: (theme) => set({ theme }),
      setMode: (mode) => set({ mode }),
      setLocale: (locale) => set({ locale }),
      toggleMode: () => set((state) => ({ mode: state.mode === "dark" ? "light" : "dark" })),
      setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
      toggleSidebarCollapsed: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

      searchQuery: "",
      statusFilter: "ALL",
      deptFilter: "ALL",

      isFilterModalOpen: false,
      sexFilter: "ALL",
      ageBucketFilter: "ALL",
      nationalityFilter: "ALL",
      bankStatusFilter: "ALL",
      nssfStatusFilter: "ALL",
      joinedFilter: "ALL",
      selectedDeptIds: new Set<string>(),
      selectedLineIds: new Set<string>(),

      isAddModalOpen: false,
      isBulkImportOpen: false,
      isAuditDrawerOpen: false,
      isUnmaskPiiAllowed: true,
      isPaymentSettingsOpen: false,
      isPolicySettingsOpen: false,
      policySettingsInitialSection: undefined,
      policySettingsGroup: "payroll",
      isErasureModalOpen: false,
      isTerminateModalOpen: false,
      isReinstateModalOpen: false,
      isDuplicateQueueOpen: false,
      isColumnCustomizerOpen: false,
      trainingWizardOpen: false,
      trainingWizardPresetEmployeeIds: [],

      setSelectedRowIds: (ids) => set({ selectedRowIds: ids }),
      toggleRowSelection: (id) => set((state) => {
        const next = new Set(state.selectedRowIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return { selectedRowIds: next };
      }),
      selectAllRows: (ids) => set({ selectedRowIds: new Set(ids) }),
      clearRowSelection: () => set({ selectedRowIds: new Set() }),

      setSearchQuery: (query) => set({ searchQuery: query }),
      setStatusFilter: (status) => set({ statusFilter: status }),
      setDeptFilter: (dept) => set({ deptFilter: dept }),

      setFilterModalOpen: (open) => set({ isFilterModalOpen: open }),
      setSexFilter: (sex) => set({ sexFilter: sex }),
      setAgeBucketFilter: (bucket) => set({ ageBucketFilter: bucket }),
      setNationalityFilter: (id) => set({ nationalityFilter: id }),
      setBankStatusFilter: (status) => set({ bankStatusFilter: status }),
      setNssfStatusFilter: (status) => set({ nssfStatusFilter: status }),
      setJoinedFilter: (bucket) => set({ joinedFilter: bucket }),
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

      setIsAddModalOpen: (open) => set({ isAddModalOpen: open }),
      setIsBulkImportOpen: (open) => set({ isBulkImportOpen: open }),
      setIsAuditDrawerOpen: (open) => set({ isAuditDrawerOpen: open }),
      setAuditLogOpen: (open) => set({ isAuditDrawerOpen: open }),
      setIsUnmaskPiiAllowed: (allowed) => set({ isUnmaskPiiAllowed: allowed }),
      setPaymentSettingsOpen: (open) => set({ isPaymentSettingsOpen: open }),
      setPolicySettingsOpen: (open, initialSection, group) => set({ isPolicySettingsOpen: open, policySettingsInitialSection: initialSection, policySettingsGroup: group ?? "payroll" }),
      setErasureModalOpen: (open) => set({ isErasureModalOpen: open }),
      setTerminateModalOpen: (open) => set({ isTerminateModalOpen: open }),
      setReinstateModalOpen: (open) => set({ isReinstateModalOpen: open }),
      setDuplicateQueueOpen: (open) => set({ isDuplicateQueueOpen: open }),
      setColumnCustomizerOpen: (open) => set({ isColumnCustomizerOpen: open }),
      openTrainingWizardWithPreset: (employeeIds) =>
        set({ trainingWizardOpen: true, trainingWizardPresetEmployeeIds: employeeIds }),
      clearTrainingWizardIntent: () =>
        set({ trainingWizardOpen: false, trainingWizardPresetEmployeeIds: [] }),
    }),
    {
      name: THEME_STORAGE_KEY,
      partialize: (state) => ({
        theme: state.theme,
        mode: state.mode,
        locale: state.locale,
        isSidebarCollapsed: state.isSidebarCollapsed,
      }),
    }
  )
);
