# EL-HR-03 — Frontend: Column Customizer Options & Category Expansion
**Status:** [x] DONE  
**Files:**
- `frontend/src/components/workforce/TableColumnCustomizerModal.tsx`
- `frontend/src/components/workforce/WorkforceTable.tsx`

---

## Background
The Table Column Customizer Modal allows users to toggle and persist visible columns in `user_table_settings`.
We need to register all newly requested HR columns in `WORKFORCE_COLUMN_OPTIONS` with bilingual labels (Khmer + English), descriptive hints, and proper category tagging (`core`, `org`, `employment`, `allowance`).

---

## Step-by-Step Changes

### Step 1 — Expand `CATEGORY_LABELS` in `frontend/src/components/workforce/TableColumnCustomizerModal.tsx`

Update `ColumnOption` interface and `CATEGORY_LABELS`:

```typescript
export interface ColumnOption {
  id: string;
  label: string;
  category?: "core" | "org" | "employment" | "contact" | "allowance";
  description?: string;
  isMandatory?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  core: "Identity & Demographics (ព័ត៌មានផ្ទាល់ខ្លួន)",
  org: "Organization & Placement (អង្គការលេខ និងទីតាំង)",
  employment: "Compensation & Contract (ប្រាក់ឈ្នួល និងកិច្ចសន្យា)",
  allowance: "Plant Allowances & Bonuses (ប្រាក់ឧបត្ថម្ភ និងរង្វាន់)",
  contact: "Contact & Extra (ទំនាក់ទំនង)",
};
```

### Step 2 — Update `WORKFORCE_COLUMN_OPTIONS` in `frontend/src/components/workforce/WorkforceTable.tsx`

Define the complete set of customizable columns:

```typescript
const WORKFORCE_COLUMN_OPTIONS: ColumnOption[] = [
  // --- Identity & Demographics ---
  { id: "empCode", label: "Employee ID / Card No (ID បុគ្គលិក)", category: "core", description: "Unique employee identification code / Smartcard", isMandatory: false },
  { id: "badgeNo", label: "Badge No (លេខកាតសម្គាល់)", category: "core", description: "Physical HR factory badge card number", isMandatory: false },
  { id: "lastName", label: "Full Name [EN] (ឈ្មោះបុគ្គលិក)", category: "core", description: "Full legal name in Latin alphabet & contract type", isMandatory: false },
  { id: "preferredName", label: "Other / Khmer Name (ឈ្មោះខ្មែរ)", category: "core", description: "Native Khmer language name", isMandatory: false },
  { id: "gender", label: "Gender (ភេទ)", category: "core", description: "Male, Female, or Other", isMandatory: false },
  { id: "age", label: "Age (អាយុ)", category: "core", description: "Age calculated from date of birth", isMandatory: false },
  { id: "province", label: "Province / City (ខេត្ត/រាជធានី)", category: "core", description: "Birthplace or residential province/state", isMandatory: false },
  { id: "joinDate", label: "Date of Joined (ថ្ងៃចូលបម្រើការងារ)", category: "core", description: "Official company onboarding / join date", isMandatory: false },
  { id: "hrUser", label: "HR User / Created By (អ្នកបង្កើត)", category: "core", description: "Admin user who registered the employee", isMandatory: false },

  // --- Organization & Placement ---
  { id: "deptName", label: "Department (ផ្នែក)", category: "org", description: "Assigned plant department", isMandatory: false },
  { id: "lineName", label: "Production Line (ខ្សែសង្វាក់)", category: "org", description: "Assigned manufacturing production line / bay", isMandatory: false },
  { id: "position", label: "Job Title / Position (មុខតំណែង)", category: "org", description: "Official job title and designation", isMandatory: false },
  { id: "grade", label: "Grade / Level (កម្រិតថ្នាក់)", category: "org", description: "Job grading level (e.g. L1 - L5)", isMandatory: false },
  { id: "costCenter", label: "Cost Center (មជ្ឈមណ្ឌលចំណាយ)", category: "org", description: "Financial ledger cost center code", isMandatory: false },

  // --- Compensation & Employment ---
  { id: "status", label: "Employment Status (ស្ថានភាពការងារ)", category: "employment", description: "Active, Probation, Suspended, or Terminated status", isMandatory: false },
  { id: "shiftGroup", label: "Shift Group (វេនការងារ)", category: "employment", description: "Scheduled shift code and working hours", isMandatory: false },
  { id: "basicWage", label: "Basic Wage (ប្រាក់ឈ្នួលគោល)", category: "employment", description: "Monthly base wage amount in USD", isMandatory: false },
  { id: "overtimeWage", label: "Overtime Basic Wage (ប្រាក់ឈ្នួលថែមម៉ោង)", category: "employment", description: "Monthly base for overtime rate calculations", isMandatory: false },

  // --- Plant Allowances & Bonuses (Conditioned on Plant Payment Setting) ---
  { id: "positionBonus", label: "Position Bonus (ប្រាក់ឧបត្ថម្ភមុខតំណែង)", category: "allowance", description: "Job title / role monthly responsibility allowance", isMandatory: false },
  { id: "skillBonus", label: "Skill Bonus (ប្រាក់ជំនាញ)", category: "allowance", description: "Technical certified skill / machine operator bonus", isMandatory: false },
  { id: "performanceBonus", label: "Performance Bonus (ប្រាក់លើកទឹកចិត្ត)", category: "allowance", description: "Monthly target / KPI incentive bonus", isMandatory: false },
  { id: "transpAllowance", label: "Transportation Allowance (ថ្លៃធ្វើដំណើរ)", category: "allowance", description: "Commuter transport allowance per Plant policy", isMandatory: false },
  { id: "attendAllowance", label: "Attendance Allowance (ប្រាក់រង្វាន់វត្តមាន)", category: "allowance", description: "Monthly perfect attendance statutory incentive", isMandatory: false },
  { id: "seniorityBonus", label: "Seniority Bonus (ប្រាក់អតីតភាពការងារ)", category: "allowance", description: "Cambodian labor law seniority payment tier", isMandatory: false },
];
```

---

## Verification
- Run `cd frontend && npx tsc --noEmit` → must pass with 0 errors.
- Open the column customizer modal and check:
  - All categories filter correctly.
  - Search bar finds columns by Khmer label, English label, or description.
