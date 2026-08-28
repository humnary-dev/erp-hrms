package workforce

import "github.com/gogf/gf/v2/frame/g"

// --- GET /employee-documents ---

type EmployeeDocumentBoardListReq struct {
	g.Meta         `path:"/employee-documents" method:"get" tags:"Documents" summary:"Employee document board — paginated cross-employee list"`
	ListQuery
	DocType        string `json:"doc_type" in:"query"`
	ExpiryDateFrom string `json:"expiry_date_from" in:"query"`
	ExpiryDateTo   string `json:"expiry_date_to" in:"query"`
}

type EmployeeDocumentBoardListItem struct {
	ID           string    `json:"id"`
	EmployeeID   string    `json:"employee_id"`
	EmpCode      string    `json:"emp_code"`
	FullName     string    `json:"full_name"`
	PreferredName string   `json:"preferred_name,omitempty"`
	Department   *RefBrief `json:"department,omitempty"`
	Line         *RefBrief `json:"line,omitempty"`
	DocType      string    `json:"doc_type"`
	DocLabel     string    `json:"doc_label"`
	DocNo        string    `json:"doc_no,omitempty"`
	IssuedDate   string    `json:"issued_date,omitempty"`
	ExpiryDate   string    `json:"expiry_date,omitempty"`
	IsVerified   bool      `json:"is_verified"`
	UploadedAt   string    `json:"uploaded_at"`
}

type EmployeeDocumentBoardListRes struct {
	g.Meta `mime:"application/json"`
	Data   []EmployeeDocumentBoardListItem `json:"data"`
	Page   PageMeta                      `json:"meta"`
}

// --- POST /employee-documents/export ---

type EmployeeDocumentBoardExportReq struct {
	g.Meta         `path:"/employee-documents/export" method:"post" tags:"Documents" summary:"Export employee document board rows as CSV/Excel (reason required)"`
	ReasonCode     string   `json:"reason_code" v:"required"`
	EmployeeIDs    []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	DocType        string   `json:"doc_type"`
	ExpiryDateFrom string   `json:"expiry_date_from"`
	ExpiryDateTo   string   `json:"expiry_date_to"`
	Search         string   `json:"search"`
	Format         string   `json:"format" v:"in:xlsx,csv" dc:"xlsx (default) or csv"`
}

type EmployeeDocumentBoardExportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}

// --- POST /employee-documents/report ---

type EmployeeDocumentBoardReportReq struct {
	g.Meta         `path:"/employee-documents/report" method:"post" tags:"Documents" summary:"Generate a printable PDF report of employee document board rows"`
	EmployeeIDs    []string `json:"employee_ids" dc:"optional explicit employee IDs; when empty, current filters apply"`
	DocType        string   `json:"doc_type"`
	ExpiryDateFrom string   `json:"expiry_date_from"`
	ExpiryDateTo   string   `json:"expiry_date_to"`
	Search         string   `json:"search"`
}

type EmployeeDocumentBoardReportRes struct {
	g.Meta           `mime:"application/json"`
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
	RowCount         int    `json:"row_count"`
}
