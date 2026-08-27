package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

// UserLanguagePrefGetReq — GET /user-preferences/language
type UserLanguagePrefGetReq struct {
	g.Meta `path:"/user-preferences/language" method:"get" tags:"User Preferences" summary:"Get user's preferred language"`
}

type UserLanguagePrefGetRes struct {
	PreferredLanguage string `json:"preferred_language"`
}

// UserLanguagePrefPutReq — PUT /user-preferences/language
type UserLanguagePrefPutReq struct {
	g.Meta            `path:"/user-preferences/language" method:"put" tags:"User Preferences" summary:"Set user's preferred language"`
	PreferredLanguage string `json:"preferred_language" v:"required|in:en,km,zh"`
}

type UserLanguagePrefPutRes struct {
	PreferredLanguage string `json:"preferred_language"`
}

// --- GET /users/me — self-service profile read (every authenticated user reads their own) ---
type UserMeGetReq struct {
	g.Meta `path:"/users/me" method:"get" tags:"User Preferences" summary:"Get the authenticated user's profile + preferences"`
}

type UserMeGetRes struct {
	ID                string `json:"id"`
	Email             string `json:"email"`
	FullName          string `json:"full_name"`
	Role              string `json:"role"`
	PreferredLanguage string `json:"preferred_language"`
	RowsPerPage       int    `json:"rows_per_page"`
	HasAvatar         bool   `json:"has_avatar"`
}

// --- PATCH /users/me — partial self-service update. Pointer fields mean "not provided" (nil)
// vs. "explicitly set to empty/zero"; only non-nil fields are written. This mirrors
// EmployeePatchReq's pointer-field convention. avatar_url is intentionally NOT settable here —
// POST /users/me/avatar is the only writer, so avatar_url always holds a real uploaded object's
// key, never an arbitrary caller-supplied string (same separation as employees.photo_url). ---
type UserMePatchReq struct {
	g.Meta            `path:"/users/me" method:"patch" tags:"User Preferences" summary:"Update the authenticated user's display name / language / rows-per-page"`
	FullName          *string `json:"full_name" v:"min-length:1|max-length:120"`
	PreferredLanguage *string `json:"preferred_language" v:"in:en,km,zh"`
	RowsPerPage       *int    `json:"rows_per_page" v:"min:1|max:500"`
}

type UserMePatchRes struct {
	ID                string `json:"id"`
	Email             string `json:"email"`
	FullName          string `json:"full_name"`
	Role              string `json:"role"`
	PreferredLanguage string `json:"preferred_language"`
	RowsPerPage       int    `json:"rows_per_page"`
	HasAvatar         bool   `json:"has_avatar"`
}

// --- POST /users/me/avatar — upload the authenticated user's account avatar (multipart).
// Stores the object key in users.avatar_url; reads go through GET /users/me/avatar which returns
// a short-lived presigned URL. Mirrors EmployeePhotoUploadReq. ---
type UserAvatarUploadReq struct {
	g.Meta `path:"/users/me/avatar" method:"post" mime:"multipart/form-data" tags:"User Preferences" summary:"Upload the authenticated user's avatar"`
	File   *ghttp.UploadFile `json:"file" v:"required"`
}

type UserAvatarUploadRes struct {
	ID string `json:"id"`
}

// --- GET /users/me/avatar — presigned download URL for the user's avatar (30s expiry), like
// EmployeePhotoReq. 404 if the user has no avatar. ---
type UserAvatarGetReq struct {
	g.Meta `path:"/users/me/avatar" method:"get" tags:"User Preferences" summary:"Get a presigned URL for the authenticated user's avatar (30s expiry)"`
}

type UserAvatarGetRes struct {
	URL       string `json:"url"`
	ExpiresIn int    `json:"expires_in"`
}