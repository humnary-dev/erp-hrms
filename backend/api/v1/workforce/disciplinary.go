package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

type DisciplinaryListReq struct {
	g.Meta `path:"/employees/:id/disciplinary-records" method:"get" tags:"Disciplinary Records" summary:"List disciplinary records for employee"`
	ID     string `json:"id" v:"required"`
}

// DisciplinaryListItem is intentionally summary-only (no `description`, no scan list) — §8:
// SUPERVISOR sees "own team, summary fields only, no scan access". HR_ADMIN/HR_OFFICER get the same
// shape here; the full detail (including scans) is only in DisciplinaryDetailRes.
type DisciplinaryListItem struct {
	ID               string `json:"id"`
	RecordType       string `json:"record_type"`
	Severity         string `json:"severity"`
	ReferenceNo      string `json:"reference_no"`
	IncidentDate     string `json:"incident_date"`
	ViolationSummary string `json:"violation_summary"`
	Status           string `json:"status"`
}

type DisciplinaryListRes struct {
	g.Meta            `mime:"application/json"`
	Data              []DisciplinaryListItem `json:"data"`
	EscalationFlagged bool                   `json:"escalation_flagged"`
}

type DisciplinaryCreateReq struct {
	g.Meta           `path:"/employees/:id/disciplinary-records" method:"post" tags:"Disciplinary Records" summary:"Create disciplinary record"`
	ID               string `json:"id" v:"required"`
	DepartmentID     string `json:"department_id" v:"required"`
	RecordType       string `json:"record_type" v:"required|in:VERBAL_WARNING,WRITTEN_WARNING,SHOW_CAUSE_NOTICE,SUSPENSION,TERMINATION_NOTICE"`
	Severity         string `json:"severity" v:"in:LOW,MEDIUM,HIGH,CRITICAL"`
	IncidentDate     string `json:"incident_date" v:"required|date"`
	ViolationSummary string `json:"violation_summary" v:"required"`
	Description      string `json:"description"`
}

type DisciplinaryCreateRes struct {
	ID                string `json:"id"`
	ReferenceNo       string `json:"reference_no"`
	EscalationFlagged bool   `json:"escalation_flagged"`
}

type DisciplinaryGetReq struct {
	g.Meta   `path:"/employees/:id/disciplinary-records/:recordId" method:"get" tags:"Disciplinary Records" summary:"Full record detail incl. scan list"`
	ID       string `json:"id" v:"required"`
	RecordID string `json:"recordId" v:"required"`
}

type DisciplinaryScanItem struct {
	DocID      string `json:"doc_id"`
	DocLabel   string `json:"doc_label"`
	UploadedAt string `json:"uploaded_at"`
}

type DisciplinaryDetail struct {
	DisciplinaryListItem
	Description            string                 `json:"description,omitempty"`
	IssuedBy               string                 `json:"issued_by,omitempty"`
	IssuedAt               string                 `json:"issued_at"`
	ApprovedBy             string                 `json:"approved_by,omitempty"`
	ApprovedAt             string                 `json:"approved_at,omitempty"`
	AcknowledgedByEmployee bool                   `json:"acknowledged_by_employee"`
	AcknowledgedAt         string                 `json:"acknowledged_at,omitempty"`
	ResolutionNotes        string                 `json:"resolution_notes,omitempty"`
	ResolvedBy             string                 `json:"resolved_by,omitempty"`
	ResolvedAt             string                 `json:"resolved_at,omitempty"`
	Scans                  []DisciplinaryScanItem `json:"scans"`
}

type DisciplinaryGetRes struct {
	g.Meta `mime:"application/json"`
	*DisciplinaryDetail
}

type DisciplinaryPatchReq struct {
	g.Meta                 `path:"/employees/:id/disciplinary-records/:recordId" method:"patch" tags:"Disciplinary Records" summary:"Update status / acknowledgement / resolution"`
	ID                     string  `json:"id" v:"required"`
	RecordID               string  `json:"recordId" v:"required"`
	Status                 *string `json:"status" v:"in:OPEN,UNDER_INVESTIGATION,CLOSED,APPEALED,RESCINDED"`
	AcknowledgedByEmployee *bool   `json:"acknowledged_by_employee"`
	ResolutionNotes        *string `json:"resolution_notes"`
	ResolvedBy             string  `json:"resolved_by"`
}

type DisciplinaryPatchRes struct {
	ID string `json:"id"`
}

type DisciplinaryApproveReq struct {
	g.Meta   `path:"/employees/:id/disciplinary-records/:recordId/approve" method:"patch" tags:"Disciplinary Records" summary:"Approve disciplinary record"`
	ID       string `json:"id" v:"required"`
	RecordID string `json:"recordId" v:"required"`
}

type DisciplinaryApproveRes struct {
	ID string `json:"id"`
}

type DisciplinaryScanUploadReq struct {
	g.Meta   `path:"/employees/:id/disciplinary-records/:recordId/scan" method:"post" mime:"multipart/form-data" tags:"Disciplinary Records" summary:"Upload scanned hard copy (multipart; stored in Document Vault)"`
	ID       string            `json:"id" v:"required"`
	RecordID string            `json:"recordId" v:"required"`
	DocCategory string         `json:"doc_category" v:"in:DAMAGE_PHOTO,SIGNED_ACKNOWLEDGEMENT,OTHER"`
	File     *ghttp.UploadFile `json:"file" v:"required"`
}

type DisciplinaryScanUploadRes struct {
	DocID string `json:"doc_id"`
}

type DisciplinaryScanDownloadReq struct {
	g.Meta   `path:"/employees/:id/disciplinary-records/:recordId/scan/:docId/download" method:"get" tags:"Disciplinary Records" summary:"Signed download URL for a scan (30s expiry)"`
	ID       string `json:"id" v:"required"`
	RecordID string `json:"recordId" v:"required"`
	DocID    string `json:"docId" v:"required"`
}

type DisciplinaryScanDownloadRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in_seconds"`
}

type DisciplinaryPrintPdfReq struct {
	g.Meta   `path:"/employees/:id/disciplinary-records/:recordId/print" method:"post" tags:"Disciplinary Records" summary:"Generate a PDF report of a disciplinary record"`
	ID       string `json:"id" v:"required"`
	RecordID string `json:"recordId" v:"required"`
}

type DisciplinaryPrintPdfRes struct {
	URL              string `json:"url"`
	ExpiresInSeconds int    `json:"expires_in_seconds"`
}

