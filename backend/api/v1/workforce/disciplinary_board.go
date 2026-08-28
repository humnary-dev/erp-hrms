package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /disciplinary-board ---

type DisciplinaryBoardListReq struct {
	g.Meta          `path:"/disciplinary-board" method:"get" tags:"Disciplinary Records" summary:"Disciplinary board — paginated cross-employee list"`
	ListQuery
	IncidentDateFrom string `json:"incident_date_from" in:"query"`
	IncidentDateTo   string `json:"incident_date_to" in:"query"`
	DepartmentID     string `json:"department_id" in:"query"`
	LineID           string `json:"line_id" in:"query"`
	PositionID       string `json:"position_id" in:"query"`
	RecordType       string `json:"record_type" in:"query" v:"in:VERBAL_WARNING,WRITTEN_WARNING,SHOW_CAUSE_NOTICE,SUSPENSION,TERMINATION_NOTICE"`
	Severity         string `json:"severity" in:"query" v:"in:LOW,MEDIUM,HIGH,CRITICAL"`
	Status           string `json:"status" in:"query" v:"in:OPEN,UNDER_INVESTIGATION,CLOSED,APPEALED,RESCINDED"`
}

type DisciplinaryBoardListItem struct {
	ID               string    `json:"id"`
	EmployeeID       string    `json:"employee_id"`
	EmpCode          string    `json:"emp_code"`
	FullName         string    `json:"full_name"`
	PreferredName    string    `json:"preferred_name,omitempty"`
	Department       *RefBrief `json:"department,omitempty"`
	Line             *RefBrief `json:"line,omitempty"`
	Position         *RefBrief `json:"position,omitempty"`
	RecordType       string    `json:"record_type"`
	Severity         string    `json:"severity"`
	ReferenceNo      string    `json:"reference_no"`
	IncidentDate     string    `json:"incident_date"`
	ViolationSummary string    `json:"violation_summary"`
	Status           string    `json:"status"`
	IssuedAt         string    `json:"issued_at,omitempty"`
}

type DisciplinaryBoardListRes struct {
	g.Meta `mime:"application/json"`
	Data   []DisciplinaryBoardListItem `json:"data"`
	Page   PageMeta                    `json:"meta"`
}

// --- POST /disciplinary-board/export ---

type DisciplinaryBoardExportReq struct {
	g.Meta           `path:"/disciplinary-board/export" method:"post" tags:"Disciplinary Records" summary:"Export disciplinary board rows as CSV/Excel (reason required)"`
	ReasonCode       string   `json:"reason_code" v:"required"`
	EmployeeIDs      []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	IncidentDateFrom string   `json:"incident_date_from"`
	IncidentDateTo   string   `json:"incident_date_to"`
	DepartmentID     string   `json:"department_id"`
	LineID           string   `json:"line_id"`
	PositionID       string   `json:"position_id"`
	RecordType       string   `json:"record_type" v:"in:VERBAL_WARNING,WRITTEN_WARNING,SHOW_CAUSE_NOTICE,SUSPENSION,TERMINATION_NOTICE"`
	Severity         string   `json:"severity" v:"in:LOW,MEDIUM,HIGH,CRITICAL"`
	Status           string   `json:"status" v:"in:OPEN,UNDER_INVESTIGATION,CLOSED,APPEALED,RESCINDED"`
	Search           string   `json:"search"`
	Format           string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type DisciplinaryBoardExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /disciplinary-board/report ---

type DisciplinaryBoardReportReq struct {
	g.Meta           `path:"/disciplinary-board/report" method:"post" tags:"Disciplinary Records" summary:"Generate a printable PDF report of disciplinary board rows"`
	EmployeeIDs      []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	IncidentDateFrom string   `json:"incident_date_from"`
	IncidentDateTo   string   `json:"incident_date_to"`
	DepartmentID     string   `json:"department_id"`
	LineID           string   `json:"line_id"`
	PositionID       string   `json:"position_id"`
	RecordType       string   `json:"record_type" v:"in:VERBAL_WARNING,WRITTEN_WARNING,SHOW_CAUSE_NOTICE,SUSPENSION,TERMINATION_NOTICE"`
	Severity         string   `json:"severity" v:"in:LOW,MEDIUM,HIGH,CRITICAL"`
	Status           string   `json:"status" v:"in:OPEN,UNDER_INVESTIGATION,CLOSED,APPEALED,RESCINDED"`
	Search           string   `json:"search"`
}

type DisciplinaryBoardReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
