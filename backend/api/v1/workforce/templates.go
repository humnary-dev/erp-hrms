package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// --- Tenant-facing: GET/POST /templates, PATCH/GET /templates/:id/... ---
// Core-Shared Master "Templates" (todos/Document_Template_System_backend_frontend.md). A tenant
// only ever sees/manages its own rows here — RLS-scoped like every other tenant table.

type TemplateListReq struct {
	g.Meta `path:"/templates" method:"get" tags:"Templates" summary:"List this tenant's document templates"`
	Type   string `json:"type" in:"query" v:"in:CONTRACT,TERMINATION_LETTER,DISCIPLINARY,CONTRACT_EVALUATION,EMPLOYEE_LIST,EMPLOYEE_ID_CARD,LABOR_MINISTRY_CERTIFICATION,NSSF_FORM"` // omit for all types
}

type TemplateListItem struct {
	ID                string `json:"id"`
	Name              string `json:"name"`
	OtherName         string `json:"other_name,omitempty"`
	Type              string `json:"type"`
	TerminationType   string `json:"termination_type,omitempty"` // set when type = TERMINATION_LETTER
	HasPdf            bool   `json:"has_pdf"`
	OverriddenByAdmin bool   `json:"overridden_by_admin"`
	UploadedAt        string `json:"uploaded_at"`
	UpdatedAt         string `json:"updated_at"`
}

type TemplateListRes struct {
	g.Meta `mime:"application/json"`
	Data   []TemplateListItem `json:"data"`
}

// TemplateUploadReq: a CONTRACT-type template is a standalone document, not tied to any one
// employment contract type at upload time — which template a contract type's Print action uses is
// configured the other way around, via tbl_employment_contract.template_id
// (EmploymentContractPatchReq), not by anything stored here. Every CONTRACT upload is therefore
// always a brand-new template row, never superseding another. A TERMINATION_LETTER upload still
// occupies a (type, termination_type) "slot" and supersedes the prior current row for that slot
// (is_current=false on the old row), mirroring employee_documents' doc_type renewal
// (documents_service.go) — termination letters have no equivalent settings screen to pick a
// template_id from, so the implicit "whichever is current" resolution is all they have.
type TemplateUploadReq struct {
	g.Meta          `path:"/templates" method:"post" mime:"multipart/form-data" tags:"Templates" summary:"Upload a new document template"`
	Name            string            `json:"name" v:"required"`
	OtherName       string            `json:"other_name"`
	Type            string            `json:"type" v:"required|in:CONTRACT,TERMINATION_LETTER,DISCIPLINARY,CONTRACT_EVALUATION,EMPLOYEE_LIST,EMPLOYEE_ID_CARD,LABOR_MINISTRY_CERTIFICATION,NSSF_FORM"`
	TerminationType string            `json:"termination_type" v:"in:RESIGNED,TERMINATED,ABANDONMENT,REDUNDANT"` // required when type=TERMINATION_LETTER
	File            *ghttp.UploadFile `json:"file" v:"required"`
}

type TemplateUploadRes struct {
	ID string `json:"id"`
}

type TemplatePatchReq struct {
	g.Meta    `path:"/templates/:id" method:"patch" tags:"Templates" summary:"Rename a template (metadata only, no file change)"`
	ID        string  `json:"id" v:"required"`
	Name      *string `json:"name"`
	OtherName *string `json:"other_name"`
}

type TemplatePatchRes struct {
	ID string `json:"id"`
}

// TemplateReplaceFileReq replaces an existing template's file content in place — same row, same
// id, no supersede/new-row semantics. Contrast with TemplateUploadReq, which always creates a new
// row: this is how a tenant fixes/updates a template's content, and TemplateUploadReq is how they
// create a genuinely new version to keep alongside the old one.
type TemplateReplaceFileReq struct {
	g.Meta    `path:"/templates/:id/file" method:"post" mime:"multipart/form-data" tags:"Templates" summary:"Replace an existing template's file in place (no new row)"`
	ID        string            `json:"id" v:"required"`
	Name      string            `json:"name"`
	OtherName string            `json:"other_name"`
	File      *ghttp.UploadFile `json:"file" v:"required"`
}

type TemplateReplaceFileRes struct {
	ID string `json:"id"`
}

type TemplateDeleteReq struct {
	g.Meta `path:"/templates/:id" method:"delete" tags:"Templates" summary:"Delete a document template"`
	ID     string `json:"id" v:"required"`
}

type TemplateDeleteRes struct {
	ID string `json:"id"`
}

// TemplateDownloadReq returns a presigned URL to the original .doc/.odt — same 30s-expiry
// convention as DocumentDownloadReq (documents.go).
type TemplateDownloadReq struct {
	g.Meta `path:"/templates/:id/download" method:"get" tags:"Templates" summary:"Signed download URL for the original .doc/.odt (30s expiry)"`
	ID     string `json:"id" v:"required"`
}

type TemplateDownloadRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in_seconds"`
}

// TemplatePdfReq returns a presigned URL to the PDF converted at upload time (utility/pdfconvert)
// — never converts on the fly, so a slow/broken conversion can't turn a read into a subprocess
// call. Errors if the template has no pdf_path (conversion failed or hadn't run yet).
type TemplatePdfReq struct {
	g.Meta `path:"/templates/:id/pdf" method:"get" tags:"Templates" summary:"Signed download URL for the converted PDF (30s expiry)"`
	ID     string `json:"id" v:"required"`
}

type TemplatePdfRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in_seconds"`
}

// --- Admin-facing: cross-tenant list + override, SYSTEM_ADMIN only ---

type AdminTemplateListReq struct {
	g.Meta `path:"/admin/templates" method:"get" tags:"Templates" summary:"List every tenant's document templates (SYSTEM_ADMIN only)"`
	Type   string `json:"type" in:"query" v:"in:CONTRACT,TERMINATION_LETTER,DISCIPLINARY,CONTRACT_EVALUATION,EMPLOYEE_LIST,EMPLOYEE_ID_CARD,LABOR_MINISTRY_CERTIFICATION,NSSF_FORM"`
}

type AdminTemplateListItem struct {
	TemplateListItem
	TenantID   string `json:"tenant_id"`
	TenantName string `json:"tenant_name"`
}

type AdminTemplateListRes struct {
	g.Meta `mime:"application/json"`
	Data   []AdminTemplateListItem `json:"data"`
}

// AdminTemplateOverrideReq replaces a specific tenant's current template for its slot — same
// supersede-not-delete semantics as a tenant's own re-upload (TemplateUploadReq), except the new
// row is flagged overridden_by_admin=true and runs as that tenant via TransactionAsRole rather
// than the caller's own tenant (see Open Design Question 1's chosen per-tenant-loop approach,
// template_service.go's AdminOverride).
type AdminTemplateOverrideReq struct {
	g.Meta    `path:"/admin/templates/:id/override" method:"post" mime:"multipart/form-data" tags:"Templates" summary:"Replace a specific tenant's current template (SYSTEM_ADMIN only)"`
	ID        string            `json:"id" v:"required"` // existing tbl_template row to supersede — identifies both the tenant and the slot
	Name      string            `json:"name"`            // omit to keep the existing name
	OtherName string            `json:"other_name"`
	File      *ghttp.UploadFile `json:"file" v:"required"`
}

type AdminTemplateOverrideRes struct {
	ID string `json:"id"`
}
