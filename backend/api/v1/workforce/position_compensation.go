package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- Position History ---

type PositionHistoryListReq struct {
	g.Meta `path:"/employees/:id/positions" method:"get" tags:"Position & Compensation" summary:"Full position history (effective-dated)"`
	ID     string `json:"id" v:"required"`
}

type PositionHistoryItem struct {
	ID                       string    `json:"id"`
	ValidFrom                string    `json:"valid_from"`
	ValidTo                  string    `json:"valid_to,omitempty"`
	Plant                    *RefBrief `json:"plant,omitempty"`
	Department               *RefBrief `json:"department,omitempty"`
	Line                     *RefBrief `json:"line,omitempty"`
	Shift                    *RefBrief `json:"shift,omitempty"`
	Grade                    *RefBrief `json:"grade,omitempty"`
	Position                 *RefBrief `json:"position,omitempty"`
	Skill                    *RefBrief `json:"skill,omitempty"`
	ReportsTo                *RefBrief `json:"reports_to,omitempty"`
	BasicWageMonthly         float64   `json:"basic_wage_monthly"`
	OvertimeBasicWageMonthly float64   `json:"overtime_basic_wage_monthly"`
	PositionBonus            float64   `json:"position_bonus,omitempty"`
	SkillBonus               float64   `json:"skill_bonus,omitempty"`
	Currency                 string    `json:"currency,omitempty"`
	ChangeReason             string    `json:"change_reason"`
}

type PositionHistoryListRes struct {
	g.Meta `mime:"application/json"`
	Data   []PositionHistoryItem `json:"data"`
}

type PositionHistoryCreateReq struct {
	g.Meta                   `path:"/employees/:id/positions" method:"post" tags:"Position & Compensation" summary:"Record position change with valid_from date"`
	ID                       string   `json:"id" v:"required"`
	ValidFrom                string   `json:"valid_from" v:"required|date"`
	PlantID                  string   `json:"plant_id" v:"required"`
	DepartmentID             string   `json:"department_id" v:"required"`
	LineID                   string   `json:"line_id"`
	ShiftID                  string   `json:"shift_id"`
	GradeID                  string   `json:"grade_id"`
	PositionID               string   `json:"position_id"`
	SkillID                  string   `json:"skill_id"`
	ReportsToID              string   `json:"reports_to_id"`
	BasicWageMonthly         float64  `json:"basic_wage_monthly" v:"min:0"`
	OvertimeBasicWageMonthly float64  `json:"overtime_basic_wage_monthly" v:"min:0"`
	PositionBonus            *float64 `json:"position_bonus" v:"min:0"`
	SkillBonus               *float64 `json:"skill_bonus" v:"min:0"`
	ChangeReason             string   `json:"change_reason" v:"required"`
}

type PositionHistoryCreateRes struct {
	ID string `json:"id"`
}

// --- Contract History ---

type ContractHistoryListReq struct {
	g.Meta `path:"/employees/:id/contracts" method:"get" tags:"Position & Compensation" summary:"Full contract history"`
	ID     string `json:"id" v:"required"`
}

type ContractHistoryItem struct {
	ID                 string    `json:"id"`
	EmploymentContract *RefBrief `json:"employment_contract,omitempty"`
	ContractFrom       string    `json:"contract_from,omitempty"`
	ContractTo         string    `json:"contract_to,omitempty"`
	Duration           int       `json:"duration,omitempty"`
	Status             string    `json:"status"`
	BasicSalary        float64   `json:"basic_salary,omitempty"`
	OtherName          string    `json:"other_name,omitempty"`
	CreatedAt          string    `json:"created_at"`
	// ReportAttached is true when a generated contract-report PDF has been persisted against this
	// contract row (report_file_url is set). The Contract History tab shows this as the contract's
	// preview and re-serves the stored file instead of regenerating on each Preview click.
	ReportAttached    bool   `json:"report_attached"`
	ReportGeneratedAt string `json:"report_generated_at,omitempty"`
}

type ContractHistoryListRes struct {
	g.Meta `mime:"application/json"`
	Data   []ContractHistoryItem `json:"data"`
}

type ContractHistoryCreateReq struct {
	g.Meta               `path:"/employees/:id/contracts" method:"post" tags:"Position & Compensation" summary:"Record new contract (initial or renewal)"`
	ID                   string  `json:"id" v:"required"`
	EmploymentContractID string  `json:"employment_contract_id" v:"required"`
	ContractFrom         string  `json:"contract_from" v:"required|date"`
	DurationMonths       int     `json:"duration_months" v:"min:0"` // 0 = derive contract_to = nil (indefinite)
	BasicSalary          float64 `json:"basic_salary" v:"min:0"`
	OtherName            string  `json:"other_name,omitempty"`
}

type ContractHistoryCreateRes struct {
	ID         string `json:"id"`
	ContractTo string `json:"contract_to,omitempty"`
}

// ContractPrintReq generates a print-ready PDF for one contract history row: the employee's
// actual data (name, position, wage, dates) merged into the employment contract type's document
// template (utility/mailmerge's placeholder tokens), then converted to PDF — replaces
// ContractHistoryTab.tsx's old hardcoded-JSX preview stub (Document_Template_System's Task 4).
//
// By default the generated report is persisted against the contract row (report_file_url/hash/
// generated_at/by on tbl_employee_contract) and re-served from storage on later calls: if a report
// is already attached and Regenerate is false, the stored file is presigned and returned without
// re-running the mailmerge/PDF conversion. Pass Regenerate=true to force a fresh generate + overwrite
// (the Actions dropdown's "Last Contract Report" does this so the report always reflects current
// data). Same 30s presigned-URL expiry convention as TemplatePdfReq/TemplateDownloadReq.
type ContractPrintReq struct {
	g.Meta     `path:"/employees/:id/contracts/:contractId/print" method:"get" tags:"Position & Compensation" summary:"Generate (or re-serve) a merged print-ready PDF for a contract history record"`
	ID         string `json:"id" v:"required"`
	ContractID string `json:"contractId" v:"required"`
	// Regenerate forces a fresh mailmerge+PDF generation and overwrites any previously attached
	// report for this contract. When false (default) and a report is already attached, the stored
	// file is re-served instead.
	Regenerate bool `json:"regenerate,omitempty"`
}

type ContractPrintRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	// Merged is false when the source template's format can't be merged into (legacy .doc's
	// binary OLE format has no practical string-substitution point) — the boilerplate PDF is
	// returned as-is in that case, with no per-employee data filled in. Also false when Stored is
	// true (a stored report is re-served as-is, no merge runs on this call).
	Merged bool `json:"merged"`
	// Stored is true when the response re-serves a previously attached report from storage instead
	// of generating fresh on this call (Regenerate=false and a report was already attached).
	Stored bool `json:"stored"`
}

// ContractsPrintMergedReq generates a single merged PDF containing the latest contract for each
// specified employee. Used by Employee List's Actions dropdown -> "Last Contract Report" when
// multiple employees are selected.
type ContractsPrintMergedReq struct {
	g.Meta      `path:"/employees/contracts/print-merged" method:"post" tags:"Position & Compensation" summary:"Generate a merged print-ready PDF containing latest contracts for multiple employees"`
	EmployeeIDs []string `json:"employee_ids" v:"required|min-length:1#employee_ids is required"`
}

type ContractsPrintMergedRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	TotalEmployees   int    `json:"total_employees"`
	MergedEmployees  int    `json:"merged_employees"`
	SkippedCount     int    `json:"skipped_count"`
}

// --- Employee Payment Settings ---

type EmployeePaymentSettingListReq struct {
	g.Meta `path:"/employees/:id/payment-settings" method:"get" tags:"Position & Compensation" summary:"Full payment-line assignment history"`
	ID     string `json:"id" v:"required"`
}

type EmployeePaymentSettingItem struct {
	ID             string    `json:"id"`
	PaymentSetting *RefBrief `json:"payment_setting,omitempty"`
	Value          float64   `json:"value"`
	ValidFrom      string    `json:"valid_from"`
	ValidTo        string    `json:"valid_to,omitempty"`
	ApprovedBy     string    `json:"approved_by,omitempty"`
}

type EmployeePaymentSettingListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeePaymentSettingItem `json:"data"`
}

type EmployeePaymentSettingCreateReq struct {
	g.Meta           `path:"/employees/:id/payment-settings" method:"post" tags:"Position & Compensation" summary:"Assign/change a payment line (approval required)"`
	ID               string  `json:"id" v:"required"`
	PaymentSettingID string  `json:"payment_setting_id" v:"required"`
	Value            float64 `json:"value" v:"required"`
	ValidFrom        string  `json:"valid_from" v:"required|date"`
	ChangeReason     string  `json:"change_reason"`
	ApprovedBy       string  `json:"approved_by" v:"required"`
}

type EmployeePaymentSettingCreateRes struct {
	ID string `json:"id"`
}

type EmployeePaymentSettingEndReq struct {
	g.Meta    `path:"/employees/:id/payment-settings/:settingId" method:"patch" tags:"Position & Compensation" summary:"End a payment line (sets valid_to)"`
	ID        string `json:"id" v:"required"`
	SettingID string `json:"settingId" v:"required"`
	ValidTo   string `json:"valid_to" v:"required|date"`
}

type EmployeePaymentSettingEndRes struct {
	ID string `json:"id"`
}

// --- Payment Setting Catalog ---

type PaymentSettingListReq struct {
	g.Meta `path:"/payment-settings" method:"get" tags:"Position & Compensation" summary:"List tenant's payment-line catalog (for dropdowns)"`
}

type PaymentSettingCatalogItem struct {
	ID             string `json:"id"`
	Code           string `json:"code"`
	Name           string `json:"name"`
	Category       string `json:"category"`
	CalcType       string `json:"calc_type"`
	IsRequired     bool   `json:"is_required"`
	FormulaVersion int    `json:"formula_version,omitempty"`
	IsActive       bool   `json:"is_active"`
}

type PaymentSettingListRes struct {
	g.Meta `mime:"application/json"`
	Data   []PaymentSettingCatalogItem `json:"data"`
}

type PaymentSettingCreateReq struct {
	g.Meta           `path:"/payment-settings" method:"post" tags:"Position & Compensation" summary:"Create a payment-line type (code, category, formula)"`
	Code             string               `json:"code" v:"required"`
	Name             string               `json:"name" v:"required"`
	Category         string               `json:"category" v:"required|in:BENEFIT,LOSS,TOTAL"`
	CalcType         string               `json:"calc_type" v:"required|in:FIXED_AMOUNT,FORMULA"`
	IsRequired       bool                 `json:"is_required"`
	Formula          string               `json:"formula"`
	FormulaTestCases []FormulaTestCaseDTO `json:"formula_test_cases"`
	ApprovedBy       string               `json:"approved_by"` // required if calc_type = FORMULA
	DisplayOrder     int                  `json:"display_order"`
}

type FormulaTestCaseDTO struct {
	Context   map[string]any `json:"context"`
	BaseValue float64        `json:"base_value"`
	Expected  float64        `json:"expected"`
}

type PaymentSettingCreateRes struct {
	ID string `json:"id"`
}

type PaymentSettingPatchReq struct {
	g.Meta           `path:"/payment-settings/:id" method:"patch" tags:"Position & Compensation" summary:"Edit a payment-line type (bumps formula_version)"`
	ID               string               `json:"id" v:"required"`
	Name             *string              `json:"name"`
	IsActive         *bool                `json:"is_active"`
	Formula          *string              `json:"formula"`
	FormulaTestCases []FormulaTestCaseDTO `json:"formula_test_cases"`
	ApprovedBy       string               `json:"approved_by"` // required if Formula is being changed
}

type PaymentSettingPatchRes struct {
	ID             string `json:"id"`
	FormulaVersion int    `json:"formula_version,omitempty"`
}

// --- Bank Accounts ---

type BankAccountListReq struct {
	g.Meta `path:"/employees/:id/bank-accounts" method:"get" tags:"Position & Compensation" summary:"List bank accounts"`
	ID     string `json:"id" v:"required"`
	Unmask bool   `json:"unmask" in:"query"` // PAYROLL_MANAGER only, separately audit-logged — §8
}

type BankAccountItem struct {
	ID              string  `json:"id"`
	AccountHolder   string  `json:"account_holder"`
	BankName        string  `json:"bank_name"`
	AccountNoMasked string  `json:"account_no"` // masked unless Unmask=true and caller is PAYROLL_MANAGER
	IFSCCode        string  `json:"ifsc_code,omitempty"`
	SwiftCode       string  `json:"swift_code,omitempty"`
	AccountType     string  `json:"account_type"`
	SplitPct        float64 `json:"split_pct"`
	IsPrimary       bool    `json:"is_primary"`
	IsActive        bool    `json:"is_active"`
	HoldUntil       string  `json:"hold_until,omitempty"`
}

type BankAccountListRes struct {
	g.Meta `mime:"application/json"`
	Data   []BankAccountItem `json:"data"`
}

type BankAccountCreateReq struct {
	g.Meta        `path:"/employees/:id/bank-accounts" method:"post" tags:"Position & Compensation" summary:"Add bank account"`
	ID            string  `json:"id" v:"required"`
	AccountHolder string  `json:"account_holder" v:"required"`
	BankName      string  `json:"bank_name" v:"required"`
	AccountNo     string  `json:"account_no" v:"required|bank-account"`
	IFSCCode      string  `json:"ifsc_code"`
	SwiftCode     string  `json:"swift_code" v:"swift-code"`
	AccountType   string  `json:"account_type"`
	SplitPct      float64 `json:"split_pct" v:"required|min:0|max:100"`
	IsPrimary     bool    `json:"is_primary"`
}

type BankAccountCreateRes struct {
	ID string `json:"id"`
}

type BankAccountPatchReq struct {
	g.Meta    `path:"/employees/:id/bank-accounts/:accId" method:"patch" tags:"Position & Compensation" summary:"Update / deactivate bank account"`
	ID        string   `json:"id" v:"required"`
	AccID     string   `json:"accId" v:"required"`
	SplitPct  *float64 `json:"split_pct" v:"min:0|max:100"`
	IsPrimary *bool    `json:"is_primary"`
	IsActive  *bool    `json:"is_active"`
}

type BankAccountPatchRes struct {
	ID string `json:"id"`
}

// --- Unions ---

type EmployeeUnionListReq struct {
	g.Meta `path:"/employees/:id/unions" method:"get" tags:"Position & Compensation" summary:"List union memberships"`
	ID     string `json:"id" v:"required"`
}

type EmployeeUnionItem struct {
	ID           string    `json:"id"`
	Union        *RefBrief `json:"union,omitempty"`
	DateOfJoined string    `json:"date_of_joined,omitempty"`
	IsActive     bool      `json:"is_active"`
}

type EmployeeUnionListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeUnionItem `json:"data"`
}

type EmployeeUnionCreateReq struct {
	g.Meta       `path:"/employees/:id/unions" method:"post" tags:"Position & Compensation" summary:"Add union membership"`
	ID           string `json:"id" v:"required"`
	UnionID      string `json:"union_id" v:"required"`
	DateOfJoined string `json:"date_of_joined"`
}

type EmployeeUnionCreateRes struct {
	ID string `json:"id"`
}

type EmployeeUnionPatchReq struct {
	g.Meta       `path:"/employees/:id/unions/:membershipId" method:"patch" tags:"Position & Compensation" summary:"Update / deactivate union membership"`
	ID           string `json:"id" v:"required"`
	MembershipID string `json:"membershipId" v:"required"`
	IsActive     *bool  `json:"is_active"`
}

type EmployeeUnionPatchRes struct {
	ID string `json:"id"`
}

type UnionListReq struct {
	g.Meta `path:"/unions" method:"get" tags:"Position & Compensation" summary:"List tenant's unions (master list, for dropdowns)"`
}

type UnionListItem struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	OtherName     string  `json:"other_name,omitempty"`
	LocalNo       string  `json:"local_no,omitempty"`
	ContributeFee float64 `json:"contribute_fee,omitempty"`
}

type UnionListRes struct {
	g.Meta `mime:"application/json"`
	Data   []UnionListItem `json:"data"`
}

// --- Family / Dependents ---

type FamilyListReq struct {
	g.Meta `path:"/employees/:id/family" method:"get" tags:"Position & Compensation" summary:"List family members / dependents"`
	ID     string `json:"id" v:"required"`
}

type FamilyItem struct {
	ID               string `json:"id"`
	FamilyType       string `json:"family_type"`
	Name             string `json:"name"`
	OtherName        string `json:"other_name,omitempty"`
	DateOfBirth      string `json:"date_of_birth,omitempty"`
	Telephone        string `json:"telephone,omitempty"`
	Job              string `json:"job,omitempty"`
	IsLivingTogether bool   `json:"is_living_together"`
	IsTaxDependent   bool   `json:"is_tax_dependent"`
}

type FamilyListRes struct {
	g.Meta `mime:"application/json"`
	Data   []FamilyItem `json:"data"`
}

type FamilyCreateReq struct {
	g.Meta           `path:"/employees/:id/family" method:"post" tags:"Position & Compensation" summary:"Add family member"`
	ID               string `json:"id" v:"required"`
	FamilyType       string `json:"family_type" v:"required|in:FATHER,MOTHER,SPOUSE,CHILD"`
	Name             string `json:"name" v:"required"`
	OtherName        string `json:"other_name"`
	DateOfBirth      string `json:"date_of_birth"`
	Telephone        string `json:"telephone" v:"phone"`
	Job              string `json:"job"`
	IsLivingTogether bool   `json:"is_living_together"`
	IsTaxDependent   bool   `json:"is_tax_dependent"`
}

type FamilyCreateRes struct {
	ID string `json:"id"`
}

type FamilyPatchReq struct {
	g.Meta           `path:"/employees/:id/family/:familyId" method:"patch" tags:"Position & Compensation" summary:"Update family member"`
	ID               string  `json:"id" v:"required"`
	FamilyID         string  `json:"familyId" v:"required"`
	FamilyType       *string `json:"family_type" v:"in:FATHER,MOTHER,SPOUSE,CHILD"`
	Name             *string `json:"name"`
	OtherName        *string `json:"other_name"`
	DateOfBirth      *string `json:"date_of_birth"`
	Telephone        *string `json:"telephone" v:"phone"`
	Job              *string `json:"job"`
	IsLivingTogether *bool   `json:"is_living_together"`
	IsTaxDependent   *bool   `json:"is_tax_dependent"`
}

type FamilyPatchRes struct {
	ID string `json:"id"`
}

type FamilyDeleteReq struct {
	g.Meta   `path:"/employees/:id/family/:familyId" method:"delete" tags:"Position & Compensation" summary:"Remove family member"`
	ID       string `json:"id" v:"required"`
	FamilyID string `json:"familyId" v:"required"`
}

type FamilyDeleteRes struct{}

// --- Job History ---

type JobHistoryListReq struct {
	g.Meta `path:"/employees/:id/job-history" method:"get" tags:"Position & Compensation" summary:"List prior work experience"`
	ID     string `json:"id" v:"required"`
}

type JobHistoryItem struct {
	ID             string    `json:"id"`
	CompanyName    string    `json:"company_name"`
	EmploymentYear string    `json:"employment_year,omitempty"`
	Position       *RefBrief `json:"position,omitempty"`
	Skill          *RefBrief `json:"skill,omitempty"`
}

type JobHistoryListRes struct {
	g.Meta `mime:"application/json"`
	Data   []JobHistoryItem `json:"data"`
}

type JobHistoryCreateReq struct {
	g.Meta         `path:"/employees/:id/job-history" method:"post" tags:"Position & Compensation" summary:"Add prior work experience entry"`
	ID             string `json:"id" v:"required"`
	CompanyName    string `json:"company_name" v:"required"`
	EmploymentYear string `json:"employment_year"`
	PositionID     string `json:"position_id"`
	SkillID        string `json:"skill_id"`
}

type JobHistoryCreateRes struct {
	ID string `json:"id"`
}

type JobHistoryPatchReq struct {
	g.Meta         `path:"/employees/:id/job-history/:jobHistoryId" method:"patch" tags:"Position & Compensation" summary:"Update prior work experience entry"`
	ID             string  `json:"id" v:"required"`
	JobHistoryID   string  `json:"jobHistoryId" v:"required"`
	CompanyName    *string `json:"company_name"`
	EmploymentYear *string `json:"employment_year"`
}

type JobHistoryPatchRes struct {
	ID string `json:"id"`
}

type JobHistoryDeleteReq struct {
	g.Meta       `path:"/employees/:id/job-history/:jobHistoryId" method:"delete" tags:"Position & Compensation" summary:"Remove prior work experience entry"`
	ID           string `json:"id" v:"required"`
	JobHistoryID string `json:"jobHistoryId" v:"required"`
}

type JobHistoryDeleteRes struct{}

// --- Dropdown master lists ---

type PositionItem struct {
	ID                      string  `json:"id"`
	Name                    string  `json:"name"`
	OtherName               string  `json:"other_name,omitempty"`
	DefaultPositionBonus    float64 `json:"default_position_bonus,omitempty"`
	EvaluationScoreStandard float64 `json:"evaluation_score_standard,omitempty"`
	DisplayOrderNo          int     `json:"display_order_no"`
}

type PositionListReq struct {
	g.Meta `path:"/positions" method:"get" tags:"Position & Compensation" summary:"List tenant's job title master list"`
}
type PositionListRes struct {
	g.Meta `mime:"application/json"`
	Data   []PositionItem `json:"data"`
}

type PositionMasterCreateReq struct {
	g.Meta                  `path:"/positions" method:"post" tags:"Position & Compensation" summary:"Create new job position"`
	Name                    string  `json:"name" v:"required"`
	OtherName               string  `json:"other_name"`
	DefaultPositionBonus    float64 `json:"default_position_bonus" v:"min:0"`
	EvaluationScoreStandard float64 `json:"evaluation_score_standard" v:"min:0"`
	DisplayOrderNo          int     `json:"display_order_no" v:"min:0"`
}
type PositionMasterCreateRes struct {
	ID string `json:"id"`
}

type PositionMasterPatchReq struct {
	g.Meta                  `path:"/positions/:id" method:"patch" tags:"Position & Compensation" summary:"Update job position name and fields"`
	ID                      string   `json:"id" v:"required"`
	Name                    *string  `json:"name"`
	OtherName               *string  `json:"other_name"`
	DefaultPositionBonus    *float64 `json:"default_position_bonus" v:"min:0"`
	EvaluationScoreStandard *float64 `json:"evaluation_score_standard" v:"min:0"`
	DisplayOrderNo          *int     `json:"display_order_no" v:"min:0"`
}
type PositionMasterPatchRes struct {
	ID string `json:"id"`
}

type PositionMasterDeleteReq struct {
	g.Meta `path:"/positions/:id" method:"delete" tags:"Position & Compensation" summary:"Delete job position"`
	ID     string `json:"id" v:"required"`
}
type PositionMasterDeleteRes struct {
	ID string `json:"id"`
}

type SkillItem struct {
	ID                string  `json:"id"`
	Name              string  `json:"name"`
	OtherName         string  `json:"other_name,omitempty"`
	DefaultSkillBonus float64 `json:"default_skill_bonus,omitempty"`
	DisplayOrderNo    int     `json:"display_order_no"`
}

type SkillListReq struct {
	g.Meta `path:"/skills" method:"get" tags:"Position & Compensation" summary:"List tenant's skill master list"`
}
type SkillListRes struct {
	g.Meta `mime:"application/json"`
	Data   []SkillItem `json:"data"`
}

type SkillCreateReq struct {
	g.Meta            `path:"/skills" method:"post" tags:"Position & Compensation" summary:"Create new skill"`
	Name              string  `json:"name" v:"required"`
	OtherName         string  `json:"other_name"`
	DefaultSkillBonus float64 `json:"default_skill_bonus" v:"min:0"`
	DisplayOrderNo    int     `json:"display_order_no" v:"min:0"`
}
type SkillCreateRes struct {
	ID string `json:"id"`
}

type SkillPatchReq struct {
	g.Meta            `path:"/skills/:id" method:"patch" tags:"Position & Compensation" summary:"Update skill name and fields"`
	ID                string   `json:"id" v:"required"`
	Name              *string  `json:"name"`
	OtherName         *string  `json:"other_name"`
	DefaultSkillBonus *float64 `json:"default_skill_bonus" v:"min:0"`
	DisplayOrderNo    *int     `json:"display_order_no" v:"min:0"`
}
type SkillPatchRes struct {
	ID string `json:"id"`
}

type SkillDeleteReq struct {
	g.Meta `path:"/skills/:id" method:"delete" tags:"Position & Compensation" summary:"Delete skill"`
	ID     string `json:"id" v:"required"`
}
type SkillDeleteRes struct {
	ID string `json:"id"`
}

type GradeItem struct {
	ID                         string  `json:"id"`
	Name                       string  `json:"name"`
	OtherName                  string  `json:"other_name,omitempty"`
	Point                      int     `json:"point,omitempty"`
	DefaultBasicWageMonthly    float64 `json:"default_basic_wage_monthly,omitempty"`
	DefaultOvertimeWagePerHour float64 `json:"default_overtime_wage_per_hour,omitempty"`
	DisplayOrderNo             int     `json:"display_order_no"`
}

type GradeListReq struct {
	g.Meta `path:"/grades" method:"get" tags:"Position & Compensation" summary:"List tenant's grade master list"`
}
type GradeListRes struct {
	g.Meta `mime:"application/json"`
	Data   []GradeItem `json:"data"`
}

// GradeCreateReq/GradePatchReq's DefaultBasicWageMonthly/DefaultOvertimeWagePerHour: moved here
// from tbl_position (todos/MOD-01/Move_Wage_Defaults_Position_To_Grade_backend_frontend.md) — an
// employee's wage defaults now come from their assigned pay grade, not their position. Not to be
// confused with tbl_employment_contract's own unrelated default_basic_wage_monthly (a contract
// type's wage floor for auto-promotion, see profilevalidation.go's MaybeAutoPromoteWage).
type GradeCreateReq struct {
	g.Meta                     `path:"/grades" method:"post" tags:"Position & Compensation" summary:"Create new pay grade"`
	Name                       string  `json:"name" v:"required"`
	OtherName                  string  `json:"other_name"`
	Point                      int     `json:"point" v:"min:0"`
	DefaultBasicWageMonthly    float64 `json:"default_basic_wage_monthly" v:"min:0"`
	DefaultOvertimeWagePerHour float64 `json:"default_overtime_wage_per_hour" v:"min:0"`
	DisplayOrderNo             int     `json:"display_order_no" v:"min:0"`
}
type GradeCreateRes struct {
	ID string `json:"id"`
}

type GradePatchReq struct {
	g.Meta                     `path:"/grades/:id" method:"patch" tags:"Position & Compensation" summary:"Update pay grade"`
	ID                         string   `json:"id" v:"required"`
	Name                       *string  `json:"name"`
	OtherName                  *string  `json:"other_name"`
	Point                      *int     `json:"point" v:"min:0"`
	DefaultBasicWageMonthly    *float64 `json:"default_basic_wage_monthly" v:"min:0"`
	DefaultOvertimeWagePerHour *float64 `json:"default_overtime_wage_per_hour" v:"min:0"`
	DisplayOrderNo             *int     `json:"display_order_no" v:"min:0"`
}
type GradePatchRes struct {
	ID string `json:"id"`
}

type GradeDeleteReq struct {
	g.Meta `path:"/grades/:id" method:"delete" tags:"Position & Compensation" summary:"Delete pay grade"`
	ID     string `json:"id" v:"required"`
}
type GradeDeleteRes struct {
	ID string `json:"id"`
}

type EmploymentContractItem struct {
	ID                       string    `json:"id"`
	Code                     string    `json:"code"`
	Name                     string    `json:"name"`
	OtherName                string    `json:"other_name,omitempty"`
	DefaultDurationMonths    int       `json:"default_duration_months"`
	DefaultBasicWageMonthly  float64   `json:"default_basic_wage_monthly"`
	NextEmploymentContractID *string   `json:"next_employment_contract_id,omitempty"`
	NextContract             *RefBrief `json:"next_contract,omitempty"`
	IsActive                 bool      `json:"is_active"`
	DisplayOrder             int       `json:"display_order"`
	// TemplateID pins which uploaded CONTRACT-type tbl_template row Contract History's Print
	// action uses for this contract type — any such template, not necessarily the current one for
	// this type's slot (see ContractPrintReq). Empty means "no explicit pick", falls back to the
	// current template for the slot.
	TemplateID string    `json:"template_id,omitempty"`
	Template   *RefBrief `json:"template,omitempty"`
}

type EmploymentContractListReq struct {
	g.Meta `path:"/employment-contracts" method:"get" tags:"Position & Compensation" summary:"List tenant's employment contract types"`
}

type EmploymentContractListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmploymentContractItem `json:"data"`
}

type EmploymentContractCreateReq struct {
	g.Meta                   `path:"/employment-contracts" method:"post" tags:"Position & Compensation" summary:"Create new employment contract type"`
	Code                     string  `json:"code" v:"required|length:1,30"`
	Name                     string  `json:"name" v:"required|length:1,80"`
	OtherName                string  `json:"other_name"`
	DefaultDurationMonths    int     `json:"default_duration_months" v:"min:0"`
	DefaultBasicWageMonthly  float64 `json:"default_basic_wage_monthly" v:"min:0"`
	NextEmploymentContractID *string `json:"next_employment_contract_id"`
	IsActive                 bool    `json:"is_active"`
	DisplayOrder             int     `json:"display_order" v:"min:0"`
	TemplateID               string  `json:"template_id"` // must be an existing CONTRACT-type tbl_template row
}

type EmploymentContractCreateRes struct {
	ID string `json:"id"`
}

type EmploymentContractPatchReq struct {
	g.Meta                   `path:"/employment-contracts/:id" method:"patch" tags:"Position & Compensation" summary:"Update employment contract type"`
	ID                       string   `json:"id" v:"required"`
	Code                     *string  `json:"code"`
	Name                     *string  `json:"name"`
	OtherName                *string  `json:"other_name"`
	DefaultDurationMonths    *int     `json:"default_duration_months" v:"min:0"`
	DefaultBasicWageMonthly  *float64 `json:"default_basic_wage_monthly" v:"min:0"`
	NextEmploymentContractID *string  `json:"next_employment_contract_id"`
	IsActive                 *bool    `json:"is_active"`
	DisplayOrder             *int     `json:"display_order" v:"min:0"`
	// TemplateID: nil = no change, "" = clear the pick, else = set (must be an existing
	// CONTRACT-type tbl_template row) — same tri-state convention as NextEmploymentContractID.
	TemplateID *string `json:"template_id"`
}

type EmploymentContractPatchRes struct {
	ID string `json:"id"`
}

type EmploymentContractDeleteReq struct {
	g.Meta `path:"/employment-contracts/:id" method:"delete" tags:"Position & Compensation" summary:"Delete employment contract type"`
	ID     string `json:"id" v:"required"`
}

type EmploymentContractDeleteRes struct {
	ID string `json:"id"`
}
