package workforce

import "github.com/gogf/gf/v2/frame/g"

type EmployeeCodeConfigGetReq struct {
	g.Meta `path:"/settings/employee-code-config" method:"get" tags:"Employee Code Settings" summary:"Get tenant's active code scheme + prefix/digit settings"`
}

type EmployeeCodeConfigGetRes struct {
	Scheme                    string `json:"scheme"`
	StaticPrefix              string `json:"static_prefix,omitempty"`
	NumberDigitLength         int    `json:"number_digit_length"`
	Separator                 string `json:"separator"`
	TransferLineChangeEmpCode bool   `json:"transfer_line_change_emp_code"`
	UpdatedAt                 string `json:"updated_at,omitempty"`
}

type EmployeeCodeConfigPutReq struct {
	g.Meta                    `path:"/settings/employee-code-config" method:"put" tags:"Employee Code Settings" summary:"Change scheme (does not retroactively regenerate existing codes)"`
	Scheme                    string `json:"scheme" v:"required|in:NUMBER_ONLY,PREFIX_GLOBAL_NUMBER,PREFIX_LINE_SCOPED_NUMBER"`
	StaticPrefix              string `json:"static_prefix"`
	NumberDigitLength         int    `json:"number_digit_length" v:"min:1"`
	Separator                 string `json:"separator"`
	TransferLineChangeEmpCode bool   `json:"transfer_line_change_emp_code"`
}

type EmployeeCodeConfigPutRes struct{}

type EmployeeCodeHistoryReq struct {
	g.Meta `path:"/employees/:id/code-history" method:"get" tags:"Employee Code Settings" summary:"All emp_codes ever held by this employee, with valid_from/valid_to"`
	ID     string `json:"id" v:"required"`
}

type EmployeeCodeHistoryItem struct {
	EmpCode      string    `json:"emp_code"`
	Line         *RefBrief `json:"line,omitempty"`
	ValidFrom    string    `json:"valid_from"`
	ValidTo      string    `json:"valid_to,omitempty"`
	ChangeReason string    `json:"change_reason"`
}

type EmployeeCodeHistoryRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeCodeHistoryItem `json:"data"`
}
