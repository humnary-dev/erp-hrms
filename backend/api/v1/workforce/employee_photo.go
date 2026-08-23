package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// EmployeePhotoUploadReq stores the uploaded image in object storage (utility/storage, same
// SSE-S3-encrypted bucket employee_documents uses) and sets employees.photo_url to the resulting
// object key — not a directly-usable URL, matching employee_documents.file_url's existing
// convention (see documents_service.go). EmployeePhotoReq below is how a caller turns that key back
// into a real, time-limited URL for display.
type EmployeePhotoUploadReq struct {
	g.Meta `path:"/employees/:id/photo" method:"post" mime:"multipart/form-data" tags:"Employee Registry" summary:"Upload employee photo"`
	ID     string            `json:"id" v:"required"`
	File   *ghttp.UploadFile `json:"file" v:"required"`
}

type EmployeePhotoUploadRes struct {
	ID string `json:"id"`
}

// EmployeePhotoReq returns a presigned GET URL for the employee's photo, capped at
// storage.MaxPresignExpiry (30s, §8) like every other object-storage read in this module —
// deliberately not a permanently-cached URL. Callers that need to keep a photo visibly on-screen
// (an avatar, not a one-off download) are expected to refetch this before it expires, the same
// pattern DocumentVaultTab's presigned previewer already uses.
type EmployeePhotoReq struct {
	g.Meta `path:"/employees/:id/photo" method:"get" tags:"Employee Registry" summary:"Get a presigned URL for the employee's photo (30s expiry)"`
	ID     string `json:"id" v:"required"`
}

type EmployeePhotoRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in"`
}
