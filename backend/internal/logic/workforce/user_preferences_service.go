package workforce

import (
	"context"
	"fmt"
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

// maxAvatarUploadBytes caps user-avatar uploads at the same 5MB limit used for employee photos —
// a profile avatar has no legitimate reason to be larger, and a low cap keeps a careless
// multi-MB phone photo from being silently accepted.
const maxAvatarUploadBytes = 5 * 1024 * 1024 // 5MB

type userPreferencesService struct{}

func init() {
	service.RegisterUserPreferences(&userPreferencesService{})
}

func (s *userPreferencesService) LanguagePrefGet(ctx context.Context, req *v1.UserLanguagePrefGetReq) (*v1.UserLanguagePrefGetRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user not authenticated")
	}

	row, err := dbkit.Model(ctx, "users").Where("id", userID).One()
	if err != nil {
		return nil, fmt.Errorf("query user language preference: %w", err)
	}
	if row.IsEmpty() {
		return &v1.UserLanguagePrefGetRes{PreferredLanguage: "en"}, nil
	}

	lang := row["preferred_language"].String()
	if lang == "" {
		lang = "en"
	}
	return &v1.UserLanguagePrefGetRes{PreferredLanguage: lang}, nil
}

func (s *userPreferencesService) LanguagePrefPut(ctx context.Context, req *v1.UserLanguagePrefPutReq) (*v1.UserLanguagePrefPutRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user not authenticated")
	}

	_, err := dbkit.Model(ctx, "users").
		Where("id", userID).
		Data(map[string]interface{}{"preferred_language": req.PreferredLanguage}).
		Update()
	if err != nil {
		return nil, fmt.Errorf("update user language preference: %w", err)
	}

	return &v1.UserLanguagePrefPutRes{PreferredLanguage: req.PreferredLanguage}, nil
}

// profileFromRow maps a users-table row into a UserMeGetRes / UserMePatchRes, applying the same
// "blank => default" fallbacks the language endpoint uses (preferred_language => "en",
// rows_per_page => 50) so a row written before the 000082 migration (or with a NULL-ish value)
// still yields a sane profile.
func profileFromRow(row gdb.Record) *v1.UserMeGetRes {
	lang := row["preferred_language"].String()
	if lang == "" {
		lang = "en"
	}
	rowsPerPage := row["rows_per_page"].Int()
	if rowsPerPage <= 0 {
		rowsPerPage = 50
	}
	return &v1.UserMeGetRes{
		ID:                row["id"].String(),
		Email:             row["email"].String(),
		FullName:          row["full_name"].String(),
		Role:              row["role"].String(),
		PreferredLanguage: lang,
		RowsPerPage:       rowsPerPage,
		HasAvatar:         row["avatar_url"].String() != "",
	}
}

func (s *userPreferencesService) MeGet(ctx context.Context, req *v1.UserMeGetReq) (*v1.UserMeGetRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user not authenticated")
	}

	row, err := dbkit.Model(ctx, "users").Where("id", userID).One()
	if err != nil {
		return nil, fmt.Errorf("query user profile: %w", err)
	}
	if row.IsEmpty() {
		return nil, apierr.NotFound("user not found")
	}
	return profileFromRow(row), nil
}

func (s *userPreferencesService) MePatch(ctx context.Context, req *v1.UserMePatchReq) (*v1.UserMePatchRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user not authenticated")
	}

	// Build the update map from only the fields the client actually sent (nil pointer = not
	// provided). GoFrame already validated non-nil values against the struct tags; an empty
	// full_name string is blocked by min-length:1, and preferred_language/rows_per_page by their
	// in/min/max tags, so anything reaching here is valid.
	data := map[string]interface{}{}
	if req.FullName != nil {
		data["full_name"] = *req.FullName
	}
	if req.PreferredLanguage != nil {
		data["preferred_language"] = *req.PreferredLanguage
	}
	if req.RowsPerPage != nil {
		data["rows_per_page"] = *req.RowsPerPage
	}
	if len(data) == 0 {
		// Nothing to update — return the current profile rather than a no-op UPDATE.
		row, err := dbkit.Model(ctx, "users").Where("id", userID).One()
		if err != nil {
			return nil, fmt.Errorf("query user profile: %w", err)
		}
		if row.IsEmpty() {
			return nil, apierr.NotFound("user not found")
		}
		p := profileFromRow(row)
		return &v1.UserMePatchRes{
			ID:                p.ID,
			Email:             p.Email,
			FullName:          p.FullName,
			Role:              p.Role,
			PreferredLanguage: p.PreferredLanguage,
			RowsPerPage:       p.RowsPerPage,
			HasAvatar:          p.HasAvatar,
		}, nil
	}

	if _, err := dbkit.Model(ctx, "users").Where("id", userID).Data(data).Update(); err != nil {
		return nil, fmt.Errorf("update user profile: %w", err)
	}

	row, err := dbkit.Model(ctx, "users").Where("id", userID).One()
	if err != nil {
		return nil, fmt.Errorf("re-read user profile: %w", err)
	}
	if row.IsEmpty() {
		return nil, apierr.NotFound("user not found")
	}
	p := profileFromRow(row)
	return &v1.UserMePatchRes{
		ID:                p.ID,
		Email:             p.Email,
		FullName:          p.FullName,
		Role:              p.Role,
		PreferredLanguage: p.PreferredLanguage,
		RowsPerPage:       p.RowsPerPage,
		HasAvatar:          p.HasAvatar,
	}, nil
}

func (s *userPreferencesService) AvatarUpload(ctx context.Context, req *v1.UserAvatarUploadReq) (*v1.UserAvatarUploadRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user not authenticated")
	}

	contentType := req.File.Header.Get("Content-Type")
	if !strings.HasPrefix(contentType, "image/") {
		return nil, apierr.Validation("file must be an image (got " + contentType + ")")
	}
	if req.File.Size > maxAvatarUploadBytes {
		return nil, apierr.Validation(fmt.Sprintf("avatar exceeds the %dMB limit", maxAvatarUploadBytes/(1024*1024)))
	}

	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()

	// Tenant-scoped object key with a fresh UUID so re-uploads don't collide and clients can't
	// guess another user's avatar path. Mirrors the employee-photo key layout.
	objectKey := fmt.Sprintf("tenants/%s/users/%s/avatar/%s-%s",
		reqctx.TenantID(ctx), userID, uuid.NewString(), req.File.Filename)
	if _, err := storage.Upload(ctx, objectKey, file, req.File.Size, contentType); err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}

	// users has no updated_by/updated_at column (unlike employees), so this is a single-column
	// write wrapped in a transaction purely to keep the audit row atomic with the avatar_url set.
	err = dbkit.Transaction(ctx, func(ctx context.Context) error {
		if _, err := dbkit.Model(ctx, "users").Where("id", userID).Data(map[string]interface{}{
			"avatar_url": objectKey,
		}).Update(); err != nil {
			return fmt.Errorf("set avatar_url: %w", err)
		}
		return audit.LogRecordAction(ctx, userID, consts.AuditActionPhotoUpload, "user avatar uploaded")
	})
	if err != nil {
		return nil, err
	}

	return &v1.UserAvatarUploadRes{ID: userID}, nil
}

func (s *userPreferencesService) AvatarGet(ctx context.Context, req *v1.UserAvatarGetReq) (*v1.UserAvatarGetRes, error) {
	userID := reqctx.UserID(ctx)
	if userID == "" {
		return nil, fmt.Errorf("user not authenticated")
	}

	value, err := dbkit.Model(ctx, "users").Where("id", userID).Value("avatar_url")
	if err != nil {
		return nil, fmt.Errorf("query user avatar: %w", err)
	}
	objectKey := value.String()
	if objectKey == "" {
		return nil, apierr.NotFound("user has no avatar")
	}

	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("presign failed: " + err.Error())
	}
	return &v1.UserAvatarGetRes{URL: url, ExpiresIn: 30}, nil
}