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
	g.Meta     `path:"/employees/:id/documents" method:"post" mime:"multipart/form-data" tags:"Documents" summary:"Upload document (multipart)"`
	ID         string            `json:"id" v:"required"`
	DocType    string            `json:"doc_type" v:"required"`
	DocLabel   string            `json:"doc_label" v:"required"`
	IssuedDate string            `json:"issued_date" v:"required|date"`
	ExpiryDate string            `json:"expiry_date" v:"required|date"`
	File       *ghttp.UploadFile `json:"file" v:"required"`
}

type DocumentUploadRes struct {
	ID       string `json:"id"`
	FileHash string `json:"file_hash"`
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
