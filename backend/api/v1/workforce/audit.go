package workforce

import "github.com/gogf/gf/v2/frame/g"

type EmployeeAuditLogReq struct {
	g.Meta `path:"/employees/:id/audit-log" method:"get" tags:"Audit" summary:"Full audit trail for an employee record"`
	ListQuery
	ID       string `json:"id" v:"required"`
	Action   string `json:"action" in:"query"`
	FromDate string `json:"from_date" in:"query"`
	ToDate   string `json:"to_date" in:"query"`
}

type AuditLogItem struct {
	ID           string `json:"id"`
	EmployeeID   string `json:"employee_id"`
	Action       string `json:"action"`
	FieldName    string `json:"field_name,omitempty"`
	OldValue     string `json:"old_value,omitempty"`
	NewValue     string `json:"new_value,omitempty"`
	ChangedBy    string `json:"changed_by"`
	ChangedAt    string `json:"changed_at"`
	ChangeReason string `json:"change_reason,omitempty"`
	IPAddress    string `json:"ip_address,omitempty"`
	UserAgent    string `json:"user_agent,omitempty"`
}

type EmployeeAuditLogRes struct {
	g.Meta `mime:"application/json"`
	Data   []AuditLogItem `json:"data"`
	Page   PageMeta       `json:"meta"`
}

type GlobalAuditLogReq struct {
	g.Meta `path:"/audit-log" method:"get" tags:"Audit" summary:"Global audit log (filterable by actor, date, action)"`
	ListQuery
	ChangedBy string `json:"changed_by" in:"query"`
	Action    string `json:"action" in:"query"`
	FromDate  string `json:"from_date" in:"query"`
	ToDate    string `json:"to_date" in:"query"`
}

type GlobalAuditLogRes struct {
	g.Meta `mime:"application/json"`
	Data   []AuditLogItem `json:"data"`
	Page   PageMeta       `json:"meta"`
}
