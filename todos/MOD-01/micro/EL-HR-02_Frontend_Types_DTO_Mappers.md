# EL-HR-02 — Frontend: Types, DTOs & Mappers for HR Fields
**Status:** [ ] TODO  
**Files:**
- `frontend/src/lib/api/types.ts`
- `frontend/src/types/workforce.ts`
- `frontend/src/lib/api/mappers.ts`

---

## Background
The frontend TypeScript models and mappers must mirror the expanded backend DTOs. We need to update `EmployeeListItemDTO`, `Employee`, and `mapEmployeeListItem`.

---

## Step-by-Step Changes

### Step 1 — Update `EmployeeListItemDTO` in `frontend/src/lib/api/types.ts`

Add newly exposed backend fields:

```typescript
export interface EmployeeListItemDTO {
  id: string;
  emp_code: string;
  badge_no: string;
  full_name: string;
  preferred_name?: string;
  gender?: string;
  date_of_birth?: string;
  state?: string;
  city?: string;
  department?: RefBriefDTO;
  plant?: RefBriefDTO;
  line?: RefBriefDTO;
  cost_center?: RefBriefDTO;
  shift?: RefBriefDTO;
  grade?: RefBriefDTO;
  position?: RefBriefDTO;
  employment_contract?: RefBriefDTO;
  basic_wage_monthly?: number;
  overtime_basic_wage_monthly?: number;
  employee_status: string;
  join_date: string;
  biometric_enrolled: boolean;
  photo_url?: string;
  mobile_primary?: string;
  created_by?: string;
  created_by_user?: RefBriefDTO;
  created_at: string;
  updated_at: string;
}
```

### Step 2 — Update `Employee` interface in `frontend/src/types/workforce.ts`

Ensure `Employee` has:
```typescript
  badgeNo?: string;
  preferredName?: string;
  gender: "MALE" | "FEMALE" | "OTHER" | "";
  dateOfBirth: string;
  age?: number; // derived from dateOfBirth
  state?: string;
  city?: string;
  province?: string; // formatted state/city
  costCenter?: {
    id: string;
    code: string;
    name: string;
  };
  basicWageMonthly: number;
  overtimeBasicWageMonthly: number;
  createdByUser?: {
    id: string;
    name: string;
    email?: string;
  };
```

### Step 3 — Update `mapEmployeeListItem` in `frontend/src/lib/api/mappers.ts`

Update mapping logic to compute `age`, `province`, and map all fields:

```typescript
export function mapEmployeeListItem(dto: EmployeeListItemDTO): Employee {
  const [lastName = "", ...firstNames] = (dto.full_name ?? "").split(" ");
  const firstName = firstNames.join(" ");

  // Calculate age if date_of_birth is present
  let age: number | undefined;
  if (dto.date_of_birth) {
    const dob = new Date(dto.date_of_birth);
    if (!isNaN(dob.getTime())) {
      const today = new Date();
      age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
        age--;
      }
    }
  }

  return {
    id: dto.id,
    empCode: dto.emp_code,
    badgeNo: dto.badge_no,
    firstName,
    lastName,
    preferredName: dto.preferred_name,
    firstNameEn: firstName,
    lastNameEn: lastName,
    nationalId: "",
    gender: (dto.gender as "MALE" | "FEMALE" | "OTHER") ?? "",
    dateOfBirth: dto.date_of_birth ?? "",
    age,
    bloodType: "",
    nationality: "",
    state: dto.state,
    city: dto.city,
    province: dto.state || dto.city || "—",
    currentAddress: "",
    maritalStatus: "",
    mobilePrimary: dto.mobile_primary ?? "",
    emergencyContactName: "",
    emergencyContactMobile: "",
    educationDegree: "",
    photoUrl: dto.photo_url,
    joinDate: dto.join_date,
    employeeType: (dto.employment_contract?.code as ContractType) ?? "PERMANENT",
    employmentContractId: dto.employment_contract?.id,
    status: (dto.employee_status as EmployeeStatus) ?? "ACTIVE",
    plantId: dto.plant?.id,
    plantName: dto.plant?.name ?? "—",
    deptId: dto.department?.id,
    deptName: dto.department?.name ?? "—",
    lineId: dto.line?.id,
    lineName: dto.line?.name ?? "—",
    costCenter: dto.cost_center ? { id: dto.cost_center.id, code: dto.cost_center.code ?? "", name: dto.cost_center.name } : undefined,
    shiftGroup: dto.shift?.name ?? "—",
    grade: dto.grade?.name ?? "—",
    basicWageMonthly: dto.basic_wage_monthly ?? 0,
    overtimeHourlyRate: 0,
    overtimeBasicWageMonthly: dto.overtime_basic_wage_monthly ?? 0,
    position: dto.position ? { id: dto.position.id, name: dto.position.name } : undefined,
    createdByUser: dto.created_by_user ? { id: dto.created_by_user.id, name: dto.created_by_user.name, email: dto.created_by_user.code } : undefined,
    biometricEnrolled: dto.biometric_enrolled,
  };
}
```

---

## Verification
- Run `cd frontend && npx tsc --noEmit` → must pass with 0 errors.
