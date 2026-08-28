package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /employee-family ---

type EmployeeFamilyBoardListReq struct {
	g.Meta             `path:"/employee-family" method:"get" tags:"Position & Compensation" summary:"Employee family board — paginated cross-employee list with age and tax-dependent filters"`
	ListQuery
	FamilyType         string `json:"family_type" in:"query" dc:"FATHER, MOTHER, SPOUSE, or CHILD"`
	TaxDependent       string `json:"tax_dependent" in:"query" dc:"true, false, or empty for any"`
	AgeMin             int    `json:"age_min" in:"query"`
	AgeMax             int    `json:"age_max" in:"query"`
	UnderCutoff        bool   `json:"under_cutoff" in:"query" dc:"when true, only members younger than the plant's configured max age"`
	ExceedsCutoffOnly  bool   `json:"exceeds_cutoff_only" in:"query" dc:"when true, only CHILD rows marked tax-dependent but at/above the plant max age"`
}

type EmployeeFamilyBoardListItem struct {
	ID                 string    `json:"id"`
	EmployeeID         string    `json:"employee_id"`
	EmpCode            string    `json:"emp_code"`
	FullName           string    `json:"full_name"`
	PreferredName      string    `json:"preferred_name,omitempty"`
	Department         *RefBrief `json:"department,omitempty"`
	Plant              *RefBrief `json:"plant,omitempty"`
	FamilyType         string    `json:"family_type"`
	Name               string    `json:"name"`
	OtherName          string    `json:"other_name,omitempty"`
	DateOfBirth        string    `json:"date_of_birth,omitempty"`
	Age                *int      `json:"age,omitempty"`
	IsLivingTogether   bool      `json:"is_living_together"`
	IsTaxDependent     bool      `json:"is_tax_dependent"`
	TaxDependentMaxAge int       `json:"tax_dependent_max_age"`
	ExceedsAgeCutoff   bool      `json:"exceeds_age_cutoff"`
}

type EmployeeFamilyBoardListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeFamilyBoardListItem `json:"data"`
	Page   PageMeta                      `json:"meta"`
}
