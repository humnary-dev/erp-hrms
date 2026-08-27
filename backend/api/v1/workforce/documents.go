package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

type DocumentListReq struct {
	g.Meta `path:"/employees/:id/documents" method:"get" tags:"Documents" summary:"List all documents with status"`
	ID     string `json:"id" v:"required"`
}

type DocumentItem struct {
	ID         string `json:"id"`
	DocType    string `json:"doc_type"`
	DocLabel   string `json:"doc_label"`
	DocNo      string `json:"doc_no,omitempty"`
	FileHash   string `json:"file_hash,omitempty"`
	MimeType   string `json:"mime_type,omitempty"`
	IssuedDate string `json:"issued_date,omitempty"`
	ExpiryDate string `json:"expiry_date,omitempty"`
	IsVerified bool   `json:"is_verified"`
	VerifiedAt string `json:"verified_at,omitempty"`
	UploadedAt string `json:"uploaded_at"`
	IsCurrent  bool   `json:"is_current"`
}

type DocumentListRes struct {
	g.Meta `mime:"application/json"`
	Data   []DocumentItem `json:"data"`
}

type DocumentUploadReq struct {
	g.Meta   `path:"/employees/:id/documents" method:"post" mime:"multipart/form-data" tags:"Documents" summary:"Upload document (multipart)"`
	ID       string `json:"id" v:"required"`
	DocType  string `json:"doc_type" v:"required"`
	DocLabel string `json:"doc_label" v:"required"`
	// DocNo/IssuedDate/ExpiryDate are optional: the detect endpoint may prefill them from OCR, the
	// uploader confirms/edits, and non-expiring docs or docs the engine couldn't read legitimately
	// have empty values. `date` validates format only when present.
	DocNo      string            `json:"doc_no"`
	IssuedDate string            `json:"issued_date" v:"date"`
	ExpiryDate string            `json:"expiry_date" v:"date"`
	File       *ghttp.UploadFile `json:"file" v:"required"`
}

type DocumentUploadRes struct {
	ID       string `json:"id"`
	DocNo    string `json:"doc_no"`
	FileHash string `json:"file_hash"`
}

// --- POST /employees/:id/documents/detect ---

// DocumentDetectReq runs OCR field detection on an uploaded file WITHOUT storing it — the response
// is a set of editable suggestions the frontend prefills into the upload form. Detecting is
// decoupled from Upload so detected values are never silently authoritative: the uploader must
// confirm them in a follow-up Upload call. DocType scopes which doc types are worth OCR-ing (see
// ocr.SupportedDocTypes); empty = generic detection.
type DocumentDetectReq struct {
	g.Meta  `path:"/employees/:id/documents/detect" method:"post" mime:"multipart/form-data" tags:"Documents" summary:"Detect doc no / issued / expiry from an uploaded document (no storage)"`
	ID      string            `json:"id" v:"required"`
	DocType string            `json:"doc_type"`
	File    *ghttp.UploadFile `json:"file" v:"required"`
}

// DocumentDetectRes carries one confidence per field (0..1; 0 = not found) so the frontend can
// render high-confidence prefills, low-confidence guesses to double-check, and not-detected blanks
// differently — the uploader always has the final say.
type DocumentDetectRes struct {
	DocNo                string  `json:"doc_no"`
	IssuedDate           string  `json:"issued_date"`
	ExpiryDate           string  `json:"expiry_date"`
	DocNoConfidence      float32 `json:"doc_no_confidence"`
	IssuedDateConfidence float32 `json:"issued_date_confidence"`
	ExpiryDateConfidence float32 `json:"expiry_date_confidence"`
}

type DocumentVerifyReq struct {
	g.Meta `path:"/employees/:id/documents/:docId/verify" method:"patch" tags:"Documents" summary:"Mark document as verified"`
	ID     string `json:"id" v:"required"`
	DocID  string `json:"docId" v:"required"`
}

type DocumentVerifyRes struct {
	ID string `json:"id"`
}

type DocumentDownloadReq struct {
	g.Meta `path:"/employees/:id/documents/:docId/download" method:"get" tags:"Documents" summary:"Signed download URL (30s expiry)"`
	ID     string `json:"id" v:"required"`
	DocID  string `json:"docId" v:"required"`
}

type DocumentDownloadRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in_seconds"`
}
