# EL-HR-01 — Backend: DTO, Lister Whitelist & Mapping for HR Fields
**Status:** [x] DONE  
**Files:**
- `backend/api/v1/workforce/employees.go`
- `backend/internal/logic/workforce/employee_registry_service.go`
- `backend/internal/logic/workforce/employee_registry_mapping.go`

---

## Background
The `EmployeeListItem` struct returned by `GET /api/v1/workforce/employees` currently omits several personal, compensation, and placement fields (`gender`, `date_of_birth`, `preferred_name`, `state`, `city`, `basic_wage_monthly`, `overtime_basic_wage_monthly`, `cost_center`, `created_by`/`hr_user`).
We need to expose these in `EmployeeListItem`, whitelist them in `dbkit.Lister`, and populate them in `employee_registry_mapping.go`.

---

## Step-by-Step Changes

### Step 1 — Update `EmployeeListItem` in `backend/api/v1/workforce/employees.go`

Add the following fields to `EmployeeListItem`:

```go
type EmployeeListItem struct {
	ID                       string    `json:"id"`
	EmpCode                  string    `json:"emp_code"`
	BadgeNo                  string    `json:"badge_no"`
	FullName                 string    `json:"full_name"`
	PreferredName            string    `json:"preferred_name,omitempty"`
	Gender                   string    `json:"gender,omitempty"`
	DateOfBirth              string    `json:"date_of_birth,omitempty"`
	State                    string    `json:"state,omitempty"`
	City                     string    `json:"city,omitempty"`
	Department               *RefBrief `json:"department,omitempty"`
	Plant                    *RefBrief `json:"plant,omitempty"`
	Line                     *RefBrief `json:"line,omitempty"`
	CostCenter               *RefBrief `json:"cost_center,omitempty"`
	Shift                    *RefBrief `json:"shift,omitempty"`
	Grade                    *RefBrief `json:"grade,omitempty"`
	Position                 *RefBrief `json:"position,omitempty"`
	EmploymentContract       *RefBrief `json:"employment_contract,omitempty"`
	BasicWageMonthly         float64   `json:"basic_wage_monthly"`
	OvertimeBasicWageMonthly float64   `json:"overtime_basic_wage_monthly"`
	EmployeeStatus           string    `json:"employee_status"`
	JoinDate                 string    `json:"join_date"`
	BiometricEnrolled        bool      `json:"biometric_enrolled"`
	PhotoURL                 string    `json:"photo_url,omitempty"`
	MobilePrimary            string    `json:"mobile_primary,omitempty"`
	CreatedBy                string    `json:"created_by,omitempty"`
	CreatedByUser            *RefBrief `json:"created_by_user,omitempty"`
	CreatedAt                string    `json:"created_at"`
	UpdatedAt                string    `json:"updated_at"`
}
```

### Step 2 — Update Lister Whitelist in `backend/internal/logic/workforce/employee_registry_service.go`

Add new projected fields to `employeeListFields`:

```go
var employeeListFields = []string{
	"id", "emp_code", "badge_no", "full_name", "preferred_name",
	"gender", "date_of_birth", "state", "city",
	"department_id", "plant_id", "line_id", "shift_id", "grade_id",
	"position_id", "employment_contract_id",
	"basic_wage_monthly", "overtime_basic_wage_monthly",
	"employee_status", "join_date", "biometric_enrolled", "photo_url",
	"mobile_primary", "created_by", "created_at", "updated_at",
}
```

### Step 3 — Update Mapping & Batch Ref Lookups in `backend/internal/logic/workforce/employee_registry_mapping.go`

1. Update `employeeRefSpecs` to include `created_by` pointing to `users(id)`:
```go
var employeeRefSpecs = []refSpec{
	{"department_id", "departments", "name", "code"},
	{"plant_id", "plants", "name", "code"},
	{"line_id", "production_lines", "name", "code"},
	{"shift_id", "tbl_shift", "name", "code"},
	{"grade_id", "tbl_grade", "name", ""},
	{"position_id", "tbl_position", "name", ""},
	{"employment_contract_id", "tbl_employment_contract", "name", "code"},
	{"created_by", "users", "full_name", "email"},
}
```

2. Also resolve Department's Cost Center reference (via `cost_centers` table by matching `department_id` or direct cost center lookup).

3. Map the fields into `EmployeeListItem`:
```go
			PreferredName:            row["preferred_name"].String(),
			Gender:                   row["gender"].String(),
			DateOfBirth:              row["date_of_birth"].String(),
			State:                    row["state"].String(),
			City:                     row["city"].String(),
			BasicWageMonthly:         row["basic_wage_monthly"].Float64(),
			OvertimeBasicWageMonthly: row["overtime_basic_wage_monthly"].Float64(),
			CreatedBy:                row["created_by"].String(),
			CreatedByUser:            refFor(refs, "created_by", row["created_by"].String()),
```

---

## Verification
- Run `cd backend && go test -v ./...`
- Test with curl:
  ```bash
  curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:8000/api/v1/workforce/employees?page=1&page_size=5" | jq '.data.data[0]'
  ```
  Verify all new fields (`badge_no`, `gender`, `preferred_name`, `basic_wage_monthly`, etc.) are returned in the JSON payload.
