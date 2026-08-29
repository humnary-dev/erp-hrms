package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /transfers ---

type TransferListReq struct {
	g.Meta `path:"/transfers" method:"get" tags:"Employee Registry" summary:"Transfer board — paginated list of department/production-line transfers"`
	ListQuery
	TransferDateFrom   string `json:"transfer_date_from" in:"query"`
	TransferDateTo     string `json:"transfer_date_to" in:"query"`
	FromDepartmentID   string `json:"from_department_id" in:"query"`
	FromLineID         string `json:"from_line_id" in:"query"`
	TargetDepartmentID string `json:"target_department_id" in:"query"`
	TargetLineID       string `json:"target_line_id" in:"query"`
}

type TransferListItem struct {
	ID             string    `json:"id"`
	EmployeeID     string    `json:"employee_id"`
	EmpCode        string    `json:"emp_code"`
	FullName       string    `json:"full_name"`
	PreferredName  string    `json:"preferred_name,omitempty"`
	TransferDate   string    `json:"transfer_date"`
	FromDepartment *RefBrief `json:"from_department,omitempty"`
	FromLine       *RefBrief `json:"from_line,omitempty"`
	FromPlant      *RefBrief `json:"from_plant,omitempty"`
	ToDepartment   *RefBrief `json:"to_department,omitempty"`
	ToLine         *RefBrief `json:"to_line,omitempty"`
	ToPlant        *RefBrief `json:"to_plant,omitempty"`
	CreatedAt      string    `json:"created_at"`
}

type TransferListRes struct {
	g.Meta `mime:"application/json"`
	Data   []TransferListItem `json:"data"`
	Page   PageMeta           `json:"meta"`
}

// --- POST /transfers/export ---

type TransferExportReq struct {
	g.Meta             `path:"/transfers/export" method:"post" tags:"Employee Registry" summary:"Export transfer board rows as CSV/Excel (reason required)"`
	ReasonCode         string   `json:"reason_code" v:"required"`
	EmployeeIDs        []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	TransferDateFrom   string   `json:"transfer_date_from"`
	TransferDateTo     string   `json:"transfer_date_to"`
	FromDepartmentID   string   `json:"from_department_id"`
	FromLineID         string   `json:"from_line_id"`
	TargetDepartmentID string   `json:"target_department_id"`
	TargetLineID       string   `json:"target_line_id"`
	Search             string   `json:"search"`
	Format             string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type TransferExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /transfers/report ---

type TransferReportReq struct {
	g.Meta             `path:"/transfers/report" method:"post" tags:"Employee Registry" summary:"Generate a printable PDF report of transfer board rows"`
	EmployeeIDs        []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	TransferDateFrom   string   `json:"transfer_date_from"`
	TransferDateTo     string   `json:"transfer_date_to"`
	FromDepartmentID   string   `json:"from_department_id"`
	FromLineID         string   `json:"from_line_id"`
	TargetDepartmentID string   `json:"target_department_id"`
	TargetLineID       string   `json:"target_line_id"`
	Search             string   `json:"search"`
}

type TransferReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
