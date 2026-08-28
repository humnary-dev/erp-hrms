package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /terminations ---

type TerminationListReq struct {
	g.Meta `path:"/terminations" method:"get" tags:"Employee Registry" summary:"Termination board — paginated list of current termination records"`
	ListQuery
	TerminationType     string `json:"termination_type" in:"query" v:"in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`
	TerminationDateFrom string `json:"termination_date_from" in:"query"`
	TerminationDateTo   string `json:"termination_date_to" in:"query"`
	WithoutNotice       bool   `json:"without_notice" in:"query"`
}

type TerminationListItem struct {
	ID                string    `json:"id"`
	EmployeeID        string    `json:"employee_id"`
	EmpCode           string    `json:"emp_code"`
	FullName          string    `json:"full_name"`
	PreferredName     string    `json:"preferred_name,omitempty"`
	Department        *RefBrief `json:"department,omitempty"`
	Plant             *RefBrief `json:"plant,omitempty"`
	TerminationDate   string    `json:"termination_date"`
	NoticeDate        string    `json:"notice_date,omitempty"`
	TerminationType   string    `json:"termination_type"`
	TerminationReason string    `json:"termination_reason"`
	PreviousStatus    string    `json:"previous_status"`
	CreatedAt         string    `json:"created_at"`
}

type TerminationListRes struct {
	g.Meta `mime:"application/json"`
	Data   []TerminationListItem `json:"data"`
	Page   PageMeta              `json:"meta"`
}

// --- POST /terminations/export ---

type TerminationExportReq struct {
	g.Meta              `path:"/terminations/export" method:"post" tags:"Employee Registry" summary:"Export termination board rows as CSV/Excel (reason required)"`
	ReasonCode          string   `json:"reason_code" v:"required"`
	EmployeeIDs         []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	TerminationType     string   `json:"termination_type" v:"in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`
	TerminationDateFrom string   `json:"termination_date_from"`
	TerminationDateTo   string   `json:"termination_date_to"`
	WithoutNotice       bool     `json:"without_notice"`
	Search              string   `json:"search"`
	Format              string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type TerminationExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /terminations/report ---

type TerminationReportReq struct {
	g.Meta              `path:"/terminations/report" method:"post" tags:"Employee Registry" summary:"Generate a printable PDF report of termination board rows"`
	EmployeeIDs         []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	TerminationType     string   `json:"termination_type" v:"in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"`
	TerminationDateFrom string   `json:"termination_date_from"`
	TerminationDateTo   string   `json:"termination_date_to"`
	WithoutNotice       bool     `json:"without_notice"`
	Search              string   `json:"search"`
}

type TerminationReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
