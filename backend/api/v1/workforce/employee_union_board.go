package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /employee-unions ---

type EmployeeUnionBoardListReq struct {
	g.Meta          `path:"/employee-unions" method:"get" tags:"Position & Compensation" summary:"Employee union board — paginated cross-employee membership list"`
	ListQuery
	UnionID          string `json:"union_id" in:"query"`
	DateOfJoinedFrom string `json:"date_of_joined_from" in:"query"`
	DateOfJoinedTo   string `json:"date_of_joined_to" in:"query"`
	IncludeInactive  bool   `json:"include_inactive" in:"query" dc:"when false (default), only active memberships (dis_active=true)"`
}

type EmployeeUnionBoardListItem struct {
	ID           string    `json:"id"`
	EmployeeID   string    `json:"employee_id"`
	EmpCode      string    `json:"emp_code"`
	FullName     string    `json:"full_name"`
	PreferredName string   `json:"preferred_name,omitempty"`
	Department   *RefBrief `json:"department,omitempty"`
	Plant        *RefBrief `json:"plant,omitempty"`
	Union        *RefBrief `json:"union,omitempty"`
	LocalNo      string    `json:"local_no,omitempty"`
	DateOfJoined string    `json:"date_of_joined,omitempty"`
	IsActive     bool      `json:"is_active"`
	ContributeFee float64  `json:"contribute_fee,omitempty"`
}

type EmployeeUnionBoardListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeUnionBoardListItem `json:"data"`
	Page   PageMeta                     `json:"meta"`
}

// --- POST /employee-unions/export ---

type EmployeeUnionBoardExportReq struct {
	g.Meta           `path:"/employee-unions/export" method:"post" tags:"Position & Compensation" summary:"Export employee union board rows as CSV/Excel (reason required)"`
	ReasonCode       string   `json:"reason_code" v:"required"`
	EmployeeIDs      []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	UnionID          string   `json:"union_id"`
	DateOfJoinedFrom string   `json:"date_of_joined_from"`
	DateOfJoinedTo   string   `json:"date_of_joined_to"`
	IncludeInactive  bool     `json:"include_inactive"`
	Search           string   `json:"search"`
	Format           string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type EmployeeUnionBoardExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /employee-unions/report ---

type EmployeeUnionBoardReportReq struct {
	g.Meta           `path:"/employee-unions/report" method:"post" tags:"Position & Compensation" summary:"Generate a printable PDF report of employee union board rows"`
	EmployeeIDs      []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	UnionID          string   `json:"union_id"`
	DateOfJoinedFrom string   `json:"date_of_joined_from"`
	DateOfJoinedTo   string   `json:"date_of_joined_to"`
	IncludeInactive  bool     `json:"include_inactive"`
	Search           string   `json:"search"`
}

type EmployeeUnionBoardReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
