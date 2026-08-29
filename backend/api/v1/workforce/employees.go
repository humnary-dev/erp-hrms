package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// EmployeeListItem is §4.4's per-row response shape.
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
	EmploymentContract       *RefBrief `json:"employment_contract,omitempty"` // replaces stale employee_type, docs/DECISIONS.md §3
	BasicWageMonthly         float64   `json:"basic_wage_monthly,omitempty"`
	OvertimeBasicWageMonthly float64   `json:"overtime_basic_wage_monthly,omitempty"`
	EmployeeStatus           string    `json:"employee_status"`
	JoinDate                 string    `json:"join_date"`
	BiometricEnrolled        bool      `json:"biometric_enrolled"`
	PhotoURL                 string    `json:"photo_url,omitempty"`
	MobilePrimary            string    `json:"mobile_primary,omitempty"`
	NssfNo                   string    `json:"nssf_no,omitempty"`
	CreatedBy                string    `json:"created_by,omitempty"`
	CreatedByUser            *RefBrief `json:"created_by_user,omitempty"`
	CreatedAt                string    `json:"created_at"`
	UpdatedAt                string    `json:"updated_at"`
}

// EmployeeDetail is the full profile returned by GET /employees/:id — everything in
// EmployeeListItem plus the rest of §3.1's PII/contact/employment fields.
type EmployeeDetail struct {
	EmployeeListItem
	PreferredName                string                 `json:"preferred_name,omitempty"`
	DateOfBirth                  string                 `json:"date_of_birth"`
	Gender                       string                 `json:"gender,omitempty"`
	BloodType                    string                 `json:"blood_type,omitempty"`
	NationalID                   string                 `json:"national_id"`
	NationalIDExpiry             string                 `json:"national_id_expiry,omitempty"`
	PlaceOfBirth                 string                 `json:"place_of_birth,omitempty"`
	MobileSecondary              string                 `json:"mobile_secondary,omitempty"`
	EmergencyContactName         string                 `json:"emergency_contact_name,omitempty"`
	EmergencyContactMobile       string                 `json:"emergency_contact_mobile,omitempty"`
	AddressLine1                 string                 `json:"address_line1,omitempty"`
	AddressLine2                 string                 `json:"address_line2,omitempty"`
	City                         string                 `json:"city,omitempty"`
	State                        string                 `json:"state,omitempty"`
	PostalCode                   string                 `json:"postal_code,omitempty"`
	Nationality                  *RefBrief              `json:"nationality,omitempty"`
	BasicWageMonthly             float64                `json:"basic_wage_monthly"`
	OvertimeBasicWageMonthly     float64                `json:"overtime_basic_wage_monthly"`
	PositionBonus                float64                `json:"position_bonus,omitempty"`
	SkillBonus                   float64                `json:"skill_bonus,omitempty"`
	ProbationEndDate             string                 `json:"probation_end_date,omitempty"`
	LaborBookNo                  string                 `json:"labor_book_no,omitempty"`
	PayFrequency                 string                 `json:"pay_frequency"`
	Currency                     string                 `json:"currency"`
	ReportsTo                    *RefBrief              `json:"reports_to,omitempty"`
	HazardousDutyFlag            bool                   `json:"hazardous_duty_flag"`
	BiometricMethod              string                 `json:"biometric_method,omitempty"`
	IsArchived                   bool                   `json:"is_archived"`
	NssfNo                       string                 `json:"nssf_no,omitempty"`
	MaritalStatus                string                 `json:"marital_status,omitempty"`
	EmergencyContactRelationship string                 `json:"emergency_contact_relationship,omitempty"`
	IsNonExpat                   bool                   `json:"is_non_expat"`
	EducationSchoolName          string                 `json:"education_school_name,omitempty"`
	EducationDegree              string                 `json:"education_degree,omitempty"`
	EducationFieldOfStudy        string                 `json:"education_field_of_study,omitempty"`
	EducationGraduationDate      string                 `json:"education_graduation_date,omitempty"`
	LatestContract               *EmployeeContractBrief `json:"latest_contract,omitempty"`
}

type EmployeeContractBrief struct {
	ID                 string    `json:"id"`
	EmploymentContract *RefBrief `json:"employment_contract,omitempty"`
	ContractFrom       string    `json:"contract_from,omitempty"`
	ContractTo         string    `json:"contract_to,omitempty"`
	Duration           int       `json:"duration,omitempty"`
	Status             string    `json:"status,omitempty"`
	BasicSalary        float64   `json:"basic_salary,omitempty"`
	OtherName          string    `json:"other_name,omitempty"`
}

// --- GET /employees ---

type EmployeeListReq struct {
	g.Meta `path:"/employees" method:"get" tags:"Employee Registry" summary:"Paginated, filterable, sortable employee list"`
	ListQuery
	PlantID      string `json:"plant_id" in:"query"`
	DepartmentID string `json:"department_id" in:"query"`
	// DepartmentIDs/LineIDs are comma-separated multi-select variants for the department/line
	// treeview's checkbox filtering (see
	// todos/MOD-01/Employee_List_Status_Filters_Department_Line_Treeview_backend_frontend.md's
	// Macro Task 4) — take precedence over the singular DepartmentID when both are present.
	// Comma-separated (not a []string) to match this API's existing Sort/Fields query convention
	// (see ListQuery in common.go).
	DepartmentIDs  string `json:"department_ids" in:"query"`
	LineIDs        string `json:"line_ids" in:"query"`
	EmployeeType   string `json:"employee_type" in:"query"` // alias, resolved against tbl_employment_contract.code (docs/DECISIONS.md §3)
	EmployeeStatus string `json:"employee_status" in:"query"`
	ShiftID        string `json:"shift_id" in:"query"`
	GradeID        string `json:"grade_id" in:"query"`
	UnionID        string `json:"union_id" in:"query"`
	// TerminationType only narrows results when EmployeeStatus is TERMINATED (or omitted) — it's
	// the Resigned/Redundant/etc. sub-filter joined from tbl_termination.termination_type, added
	// for the Employee List advanced filters (see
	// todos/MOD-01/Employee_List_Status_Filters_Department_Line_Treeview_backend_frontend.md).
	TerminationType string `json:"termination_type" in:"query" v:"in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`
	Sex             string `json:"sex" in:"query" v:"in:MALE,FEMALE,OTHER"`
	// AgeMin/AgeMax bound employees.date_of_birth-derived age (inclusive); AgeMax omitted means
	// open-ended ("51+").
	AgeMin        int    `json:"age_min" in:"query"`
	AgeMax        int    `json:"age_max" in:"query"`
	NationalityID string `json:"nationality_id" in:"query"`
	// NssfStatus/BankStatus: HAS = the corresponding record/value is present, NOT_YET = absent.
	// Omitted (or any other value) applies no filter, matching every other optional param here.
	NssfStatus      string `json:"nssf_status" in:"query" v:"in:HAS,NOT_YET"`
	BankStatus      string `json:"bank_status" in:"query" v:"in:HAS,NOT_YET"`
	EducationDegree string `json:"education_degree" in:"query" v:"in:BACHELOR,MASTER,PHD,DIPLOMA,CERTIFICATE,HIGH_SCHOOL,MIDDLE_SCHOOL,ELEMENTARY_SCHOOL"`
	// JoinDateFrom/JoinDateTo bound employees.join_date (inclusive date strings, format YYYY-MM-DD);
	// both must be present for filtering, omitted means no join-date filter.
	JoinDateFrom string `json:"join_date_from" in:"query"`
	JoinDateTo   string `json:"join_date_to" in:"query"`
}

type EmployeeListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeListItem `json:"data"`
	Page   PageMeta           `json:"meta"`
}

// --- POST /employees ---

type EmployeeCreateReq struct {
	g.Meta                       `path:"/employees" method:"post" tags:"Employee Registry" summary:"Create new employee record"`
	BadgeNo                      string  `json:"badge_no" v:"required|length:1,8"` // physical badge card number, HR-assigned — not system-generated (see docs/DECISIONS.md-style note in employee_registry_service.go)
	FullName                     string  `json:"full_name" v:"required"`
	PreferredName                string  `json:"preferred_name"`
	DateOfBirth                  string  `json:"date_of_birth" v:"required|date|min-age:join_date"`
	Gender                       string  `json:"gender" v:"in:MALE,FEMALE,OTHER"`
	BloodType                    string  `json:"blood_type"`
	MaritalStatus                string  `json:"marital_status" v:"in:SINGLE,MARRIED,DIVORCED,WIDOWED"`
	NationalID                   string  `json:"national_id" v:"required|national-id-length"`
	NationalIDExpiry             string  `json:"national_id_expiry" v:"date"`
	PlaceOfBirth                 string  `json:"place_of_birth"`
	NssfNo                       string  `json:"nssf_no" v:"nssf-id-length"`
	LaborBookNo                  string  `json:"labor_book_no"`
	MobilePrimary                string  `json:"mobile_primary" v:"required|phone"`
	MobileSecondary              string  `json:"mobile_secondary" v:"phone"`
	EmergencyContactName         string  `json:"emergency_contact_name"`
	EmergencyContactMobile       string  `json:"emergency_contact_mobile" v:"phone"`
	EmergencyContactRelationship string  `json:"emergency_contact_relationship" v:"in:SPOUSE,PARENT,CHILD,SIBLING,RELATIVE,FRIEND,OTHER"`
	AddressLine1                 string  `json:"address_line1"`
	AddressLine2                 string  `json:"address_line2"`
	City                         string  `json:"city"`
	State                        string  `json:"state"`
	PostalCode                   string  `json:"postal_code"`
	NationalityID                string  `json:"nationality_id"`
	EmploymentContractID         string  `json:"employment_contract_id" v:"required"`
	BasicWageMonthly             float64 `json:"basic_wage_monthly" v:"required|min:0"`
	OvertimeBasicWageMonthly     float64 `json:"overtime_basic_wage_monthly" v:"min:0"`
	JoinDate                     string  `json:"join_date" v:"required|date"`
	ProbationEndDate             string  `json:"probation_end_date"`
	PayFrequency                 string  `json:"pay_frequency"`
	Currency                     string  `json:"currency"`
	PlantID                      string  `json:"plant_id" v:"required"`
	DepartmentID                 string  `json:"department_id" v:"required"`
	LineID                       string  `json:"line_id"`
	ShiftID                      string  `json:"shift_id"`
	GradeID                      string  `json:"grade_id"`
	PositionID                   string  `json:"position_id"`
	SkillID                      string  `json:"skill_id"`
	ReportsToID                  string  `json:"reports_to_id"`
	HazardousDutyFlag            bool    `json:"hazardous_duty_flag"`
	AcknowledgeDuplicateWarning  bool    `json:"acknowledge_duplicate_warning"` // must be true if a soft (mobile) duplicate match exists — §5.2
}

type EmployeeCreateRes struct {
	ID      string `json:"id"`
	EmpCode string `json:"emp_code"`
}

// --- GET /employees/next-code ---

// EmployeeNextCodePreviewReq is a non-authoritative preview of what Generate would assign right
// now — for the Add Employee wizard's live code display only. The actually-assigned code at Create
// time can differ if the counter advances in between (e.g. another employee created concurrently).
type EmployeeNextCodePreviewReq struct {
	g.Meta `path:"/employees/next-code" method:"get" tags:"Employee Registry" summary:"Preview the next employee code (non-authoritative)"`
	LineID string `json:"line_id" in:"query"` // required only under the PREFIX_LINE_SCOPED_NUMBER scheme
}

type EmployeeNextCodePreviewRes struct {
	EmpCode string `json:"emp_code"`
}

// --- GET /employees/:id ---

type EmployeeGetReq struct {
	g.Meta `path:"/employees/:id" method:"get" tags:"Employee Registry" summary:"Full employee profile"`
	ID     string `json:"id" v:"required"`
}

type EmployeeGetRes struct {
	g.Meta `mime:"application/json"`
	*EmployeeDetail
}

// --- PATCH /employees/:id ---

type EmployeePatchReq struct {
	g.Meta                       `path:"/employees/:id" method:"patch" tags:"Employee Registry" summary:"Partial update (field-level audit trail)"`
	ID                           string  `json:"id" v:"required"`
	FullName                     *string `json:"full_name"`
	PreferredName                *string `json:"preferred_name"`
	Gender                       *string `json:"gender" v:"in:MALE,FEMALE,OTHER"`
	BloodType                    *string `json:"blood_type"`
	NationalityID                *string `json:"nationality_id"`
	MobilePrimary                *string `json:"mobile_primary" v:"phone"`
	MobileSecondary              *string `json:"mobile_secondary" v:"phone"`
	EmergencyContactName         *string `json:"emergency_contact_name"`
	EmergencyContactMobile       *string `json:"emergency_contact_mobile" v:"phone"`
	AddressLine1                 *string `json:"address_line1"`
	AddressLine2                 *string `json:"address_line2"`
	City                         *string `json:"city"`
	State                        *string `json:"state"`
	PostalCode                   *string `json:"postal_code"`
	LaborBookNo                  *string `json:"labor_book_no"`
	PayFrequency                 *string `json:"pay_frequency" v:"in:MONTHLY,WEEKLY,BIWEEKLY"`
	Currency                     *string `json:"currency" v:"length:3,3"`
	ReportsToID                  *string `json:"reports_to_id"`
	HazardousDutyFlag            *bool   `json:"hazardous_duty_flag"`
	NssfNo                       *string `json:"nssf_no" v:"nssf-id-length"`
	MaritalStatus                *string `json:"marital_status" v:"in:SINGLE,MARRIED,DIVORCED,WIDOWED"`
	NationalIDExpiry             *string `json:"national_id_expiry" v:"date"`
	PlaceOfBirth                 *string `json:"place_of_birth"`
	EmergencyContactRelationship *string `json:"emergency_contact_relationship" v:"in:SPOUSE,PARENT,CHILD,SIBLING,RELATIVE,FRIEND,OTHER"`
	IsNonExpat                   *bool   `json:"is_non_expat"`
	EducationSchoolName          *string `json:"education_school_name"`
	EducationDegree              *string `json:"education_degree"`
	EducationFieldOfStudy        *string `json:"education_field_of_study"`
	EducationGraduationDate      *string `json:"education_graduation_date"`
	JoinDate                     *string `json:"join_date" v:"date"`
	ChangeReason                 string  `json:"change_reason"`
	// biometric_method and is_archived are deliberately not here: the former is consent-gated via
	// POST /employees/:id/biometric-enrollment (§8 item 8) and must not be settable through a
	// generic profile edit that bypasses that consent check; the latter is a distinct lifecycle
	// action, not a profile field. photo_url is also excluded — POST /employees/:id/photo
	// (employee_photo.go) is the only writer, so photo_url always holds a real uploaded object's
	// key, never an arbitrary caller-supplied string.
}

type EmployeePatchRes struct {
	ID string `json:"id"`
}

// --- PATCH /employees/:id/national-id ---

// EmployeeNationalIDPatchReq backfills the employee's national_id from a confirmed document upload
// (e.g. the OCR-detected NATIONAL_ID document number the uploader confirmed in the Document Vault).
// It is the ONLY way to set national_id after creation: the field is deliberately excluded from
// EmployeePatchReq (create-once-then-immutable PII, see that struct's exclusion comment). The
// endpoint refuses to overwrite an existing non-empty national_id — it only fills a blank one — so a
// re-upload of a NATIONAL_ID doc can never silently clobber a value set at onboarding. Validation
// reuses the same tenant-configured national-id-length rule as creation.
type EmployeeNationalIDPatchReq struct {
	g.Meta       `path:"/employees/:id/national-id" method:"patch" tags:"Employee Registry" summary:"Backfill national_id from a confirmed document upload (blank-only, never overwrites)"`
	ID           string `json:"id" v:"required"`
	NationalID   string `json:"national_id" v:"required|national-id-length"`
	ChangeReason string `json:"change_reason"`
}

type EmployeeNationalIDPatchRes struct {
	ID string `json:"id"`
}

// --- POST /employees/:id/terminate ---

type EmployeeTerminateReq struct {
	g.Meta            `path:"/employees/:id/terminate" method:"post" tags:"Employee Registry" summary:"Terminate employee"`
	ID                string `json:"id" v:"required"`
	NoticeDate        string `json:"notice_date"`
	TerminationDate   string `json:"termination_date" v:"required|date"`
	TerminationType   string `json:"termination_type" v:"required|in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`
	TerminationReason string `json:"termination_reason" v:"required|min-length:10"`
}

type EmployeeTerminateRes struct {
	ID             string `json:"id"`
	EmployeeStatus string `json:"employee_status"`
}

// --- POST /employees/:id/reinstate ---

type EmployeeReinstateReq struct {
	g.Meta `path:"/employees/:id/reinstate" method:"post" tags:"Employee Registry" summary:"Reinstate terminated employee"`
	ID     string `json:"id" v:"required"`
	Reason string `json:"reason" v:"required"`
}

type EmployeeReinstateRes struct {
	ID             string `json:"id"`
	EmployeeStatus string `json:"employee_status"`
}

// --- POST /employees/bulk-import ---

type BulkImportCreateReq struct {
	g.Meta `path:"/employees/bulk-import" method:"post" mime:"multipart/form-data" tags:"Employee Registry" summary:"Upload CSV/Excel, returns import job ID"`
	File   *ghttp.UploadFile `json:"file" v:"required"`
}

type BulkImportCreateRes struct {
	JobID string `json:"job_id"`
}

// --- GET /employees/bulk-import/:jobId ---

type BulkImportStatusReq struct {
	g.Meta `path:"/employees/bulk-import/:jobId" method:"get" tags:"Employee Registry" summary:"Poll import job status and error report"`
	JobID  string `json:"jobId" v:"required"`
}

type BulkImportStatusRes struct {
	JobID         string `json:"job_id"`
	Status        string `json:"status"`
	TotalRows     int    `json:"total_rows"`
	ProcessedRows int    `json:"processed_rows"`
	SuccessCount  int    `json:"success_count"`
	ErrorCount    int    `json:"error_count"`
	ErrorReport   string `json:"error_report,omitempty"`  // raw JSON array, passed through as-is
	CreatedRefs   string `json:"created_refs,omitempty"`  // raw JSON array of auto-created reference objects
	CreatedAt     string `json:"created_at"`
	CompletedAt   string `json:"completed_at,omitempty"`
}

// --- GET /employees/duplicates ---

type DuplicateListReq struct {
	g.Meta `path:"/employees/duplicates" method:"get" tags:"Employee Registry" summary:"List unresolved duplicate detection queue"`
	ListQuery
}

type DuplicateListItem struct {
	ID              string   `json:"id"`
	NewEmployee     RefBrief `json:"new_employee"`
	MatchedEmployee RefBrief `json:"matched_employee"`
	MatchType       string   `json:"match_type"`
	Status          string   `json:"status"`
	CreatedAt       string   `json:"created_at"`
}

type DuplicateListRes struct {
	g.Meta `mime:"application/json"`
	Data   []DuplicateListItem `json:"data"`
	Page   PageMeta            `json:"meta"`
}

// --- POST /employees/duplicates/:id/resolve ---

type DuplicateResolveReq struct {
	g.Meta          `path:"/employees/duplicates/:id/resolve" method:"post" tags:"Employee Registry" summary:"Mark duplicate as merged or dismissed"`
	ID              string `json:"id" v:"required"`
	Resolution      string `json:"resolution" v:"required|in:MERGED,DISMISSED"`
	ResolutionNotes string `json:"resolution_notes"`
}

type DuplicateResolveRes struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

// --- GET /employees/export ---

// EmployeeExportReq is §8's "bulk export requires HR_ADMIN role + reason code entry" — the RBAC
// table restricts the route to HR_ADMIN, and ReasonCode is mandatory so the resulting audit trail
// (one PII_ACCESS/DATA_EXPORT row per exported employee — see employee_registry_export.go) always
// carries a documented business reason, not just "someone with the role did it".
type EmployeeExportReq struct {
	g.Meta         `path:"/employees/export" method:"post,get" tags:"Employee Registry" summary:"Bulk export employee registry as CSV/Excel (HR_ADMIN only, reason required)"`
	ReasonCode     string   `json:"reason_code" v:"required" dc:"business reason for this data export, written to the audit trail"`
	EmployeeIDs    []string `json:"employee_ids" dc:"optional list of explicit employee IDs to export"`
	PlantID        string   `json:"plant_id"`
	DepartmentID   string   `json:"department_id"`
	EmployeeStatus string   `json:"employee_status"`
	Format         string   `json:"format" v:"in:xlsx,csv" dc:"export format (xlsx or csv, defaults to xlsx)"`
}

type EmployeeExportRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in"`
	RowCount  int    `json:"row_count"`
}

// --- POST /employees/id-card/print ---

// EmployeeIDCardPrintReq mirrors ContractEvaluationPrintPdfReq's shape (contract_evaluations.go):
// a bulk EmployeeIDs list, since ID cards are naturally a roster document — one selected employee
// with a tbl_template.type=EMPLOYEE_ID_CARD template uploaded mailmerges into it, otherwise (no
// template, or more than one employee) falls back to a built-in multi-card HTML layout. See
// EmployeeIDCardPrintPdf in employee_registry_reports.go.
type EmployeeIDCardPrintReq struct {
	g.Meta      `path:"/employees/id-card/print" method:"post" tags:"Employee Registry" summary:"Generate Employee ID Card report PDF for selected employees"`
	EmployeeIDs []string `json:"employee_ids" v:"required"`
}

type EmployeeIDCardPrintRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
}

// --- POST /employees/:id/labor-ministry-certification/print ---

// LaborMinistryCertificationPrintReq is deliberately single-employee (unlike the ID card report
// above) — a Labor Ministry certification is an individual employee's legal document, not a group
// roster. Mirrors DisciplinaryPrintPdfReq's single-employee shape.
type LaborMinistryCertificationPrintReq struct {
	g.Meta `path:"/employees/:id/labor-ministry-certification/print" method:"post" tags:"Employee Registry" summary:"Generate Job Certification for Labor Ministry PDF"`
	ID     string `json:"id" v:"required"`
}

type LaborMinistryCertificationPrintRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
}

// --- POST /employees/:id/nssf-form/print ---

// NssfFormPrintReq is single-employee for the same reason as LaborMinistryCertificationPrintReq.
type NssfFormPrintReq struct {
	g.Meta `path:"/employees/:id/nssf-form/print" method:"post" tags:"Employee Registry" summary:"Generate NSSF Form PDF"`
	ID     string `json:"id" v:"required"`
}

type NssfFormPrintRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
}

// --- DELETE /employees/:id/pii ---

// EmployeePIIEraseReq is §8's DPDP/GDPR right-to-erasure route — wires the HTTP layer onto
// workforce.Erase (internal/logic/workforce/pii_erasure.go), which already implements the
// pseudonymization itself; this type only adds the route and the required documented reason.
type EmployeePIIEraseReq struct {
	g.Meta `path:"/employees/:id/pii" method:"delete" tags:"Employee Registry" summary:"DPDP/GDPR right-to-erasure: pseudonymize PII, retain employment shell"`
	ID     string `json:"id" v:"required"`
	Reason string `json:"reason" v:"required" dc:"documented legal/compliance reason, written to the audit trail"`
}

type EmployeePIIEraseRes struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

// --- POST /employees/:id/biometric-enrollment ---

// BiometricEnrollmentReq implements §8's "employee consent obtained before biometric enrollment
// (signed form in Document Vault)": the logic layer (employee_registry_biometric.go) blocks this
// call unless a current, verified `BIOMETRIC_CONSENT` document already exists for the employee —
// this request only carries which method was enrolled, not the consent itself.
type BiometricEnrollmentReq struct {
	g.Meta          `path:"/employees/:id/biometric-enrollment" method:"post" tags:"Employee Registry" summary:"Record biometric enrollment (requires prior signed consent doc)"`
	ID              string `json:"id" v:"required"`
	BiometricMethod string `json:"biometric_method" v:"required|in:FINGERPRINT,FACE,RFID,PIN"`
}

type BiometricEnrollmentRes struct {
	ID                  string `json:"id"`
	BiometricEnrolled   bool   `json:"biometric_enrolled"`
	BiometricMethod     string `json:"biometric_method"`
	BiometricEnrolledAt string `json:"biometric_enrolled_at"`
}

// --- GET /biometric-devices — Core-Shared Master "Biometric Hardware Devices" ---

type BiometricDeviceListReq struct {
	g.Meta `path:"/biometric-devices" method:"get" tags:"Employee Registry" summary:"Biometric terminal hardware list"`
}

type BiometricDeviceListItem struct {
	ID         string    `json:"id"`
	Name       string    `json:"name"`
	IPAddress  string    `json:"ip_address"`
	DeviceType string    `json:"device_type"`
	Plant      *RefBrief `json:"plant,omitempty"`
	Status     string    `json:"status"`
}

type BiometricDeviceListRes struct {
	g.Meta `mime:"application/json"`
	Data   []BiometricDeviceListItem `json:"data"`
}

type NationalityItem struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	ISOCode    string `json:"iso_code"`
	IsNonExpat bool   `json:"is_non_expat"`
}

type NationalityListReq struct {
	g.Meta `path:"/nationalities" method:"get" tags:"Employee Registry" summary:"List standard nationalities"`
}

type NationalityListRes struct {
	g.Meta `mime:"application/json"`
	Data   []NationalityItem `json:"data"`
}
