package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /employee-contracts ---

type EmployeeContractBoardListReq struct {
	g.Meta          `path:"/employee-contracts" method:"get" tags:"Contracts" summary:"Employee contract board — paginated cross-employee signed contract list"`
	ListQuery
	Status          string `json:"status" in:"query" dc:"ACTIVE, EXPIRED, RENEWED, or TERMINATED"`
	ContractTypeID  string `json:"contract_type_id" in:"query" dc:"tbl_employment_contract.id"`
	ContractFromFrom string `json:"contract_from_from" in:"query"`
	ContractFromTo   string `json:"contract_from_to" in:"query"`
	ContractToFrom  string `json:"contract_to_from" in:"query"`
	ContractToTo    string `json:"contract_to_to" in:"query"`
}

type EmployeeContractBoardListItem struct {
	ID             string    `json:"id"`
	EmployeeID     string    `json:"employee_id"`
	EmpCode        string    `json:"emp_code"`
	FullName       string    `json:"full_name"`
	PreferredName  string    `json:"preferred_name,omitempty"`
	Department     *RefBrief `json:"department,omitempty"`
	Line           *RefBrief `json:"line,omitempty"`
	Plant          *RefBrief `json:"plant,omitempty"`
	Position       *RefBrief `json:"position,omitempty"`
	ContractType   *RefBrief `json:"contract_type,omitempty"`
	ContractFrom   string    `json:"contract_from"`
	ContractTo     string    `json:"contract_to,omitempty"`
	Duration       int       `json:"duration"`
	Status         string    `json:"status"`
	BasicSalary    float64   `json:"basic_salary"`
}

type EmployeeContractBoardListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeContractBoardListItem `json:"data"`
	Page   PageMeta                        `json:"meta"`
}

// --- POST /employee-contracts/export ---

type EmployeeContractBoardExportReq struct {
	g.Meta         `path:"/employee-contracts/export" method:"post" tags:"Contracts" summary:"Export employee contract board rows as CSV/Excel (reason required)"`
	ReasonCode     string   `json:"reason_code" v:"required"`
	EmployeeIDs    []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	Status         string   `json:"status"`
	ContractTypeID string   `json:"contract_type_id"`
	ContractFromFrom string `json:"contract_from_from"`
	ContractFromTo   string `json:"contract_from_to"`
	ContractToFrom string   `json:"contract_to_from"`
	ContractToTo   string   `json:"contract_to_to"`
	Search         string   `json:"search"`
	Format         string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type EmployeeContractBoardExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /employee-contracts/report ---

type EmployeeContractBoardReportReq struct {
	g.Meta         `path:"/employee-contracts/report" method:"post" tags:"Contracts" summary:"Generate a printable PDF report of employee contract board rows"`
	EmployeeIDs    []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	Status         string   `json:"status"`
	ContractTypeID string   `json:"contract_type_id"`
	ContractFromFrom string `json:"contract_from_from"`
	ContractFromTo   string `json:"contract_from_to"`
	ContractToFrom string   `json:"contract_to_from"`
	ContractToTo   string   `json:"contract_to_to"`
	Search         string   `json:"search"`
}

type EmployeeContractBoardReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
