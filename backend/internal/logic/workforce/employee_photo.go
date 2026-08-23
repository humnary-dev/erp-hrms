package workforce

import (
	"context"
	"fmt"
	"strings"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

// maxPhotoUploadBytes caps avatar uploads well below employee_documents' effectively-unbounded
// scan uploads — a profile photo has no legitimate reason to be large, and a low cap keeps a
// careless multi-MB phone photo from being silently accepted.
const maxPhotoUploadBytes = 5 * 1024 * 1024 // 5MB

func (s *employeeRegistryService) UploadPhoto(ctx context.Context, req *v1.EmployeePhotoUploadReq) (*v1.EmployeePhotoUploadRes, error) {
	if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
		return nil, apierr.NotFound("employee not found")
	}

	contentType := req.File.Header.Get("Content-Type")
	if !strings.HasPrefix(contentType, "image/") {
		return nil, apierr.Validation("file must be an image (got " + contentType + ")")
	}
	if req.File.Size > maxPhotoUploadBytes {
		return nil, apierr.Validation(fmt.Sprintf("photo exceeds the %dMB limit", maxPhotoUploadBytes/(1024*1024)))
	}

	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()

	objectKey := fmt.Sprintf("tenants/%s/employees/%s/photo/%s-%s",
		reqctx.TenantID(ctx), req.ID, uuid.NewString(), req.File.Filename)
	if _, err := storage.Upload(ctx, objectKey, file, req.File.Size, contentType); err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}

	err = dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}
		if _, err := dbkit.Model(ctx, "employees").Where("id", req.ID).Data(g.Map{
			"photo_url":  objectKey,
			"updated_by": reqctx.UserID(ctx),
		}).Update(); err != nil {
			return fmt.Errorf("set photo_url: %w", err)
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionPhotoUpload, "profile photo uploaded")
	})
	if err != nil {
		return nil, err
	}

	return &v1.EmployeePhotoUploadRes{ID: req.ID}, nil
}

func (s *employeeRegistryService) GetPhoto(ctx context.Context, req *v1.EmployeePhotoReq) (*v1.EmployeePhotoRes, error) {
	var objectKey string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		value, err := dbkit.Model(ctx, "employees").Where("id", req.ID).Value("photo_url")
		if err != nil {
			return err
		}
		objectKey = value.String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	if objectKey == "" {
		return nil, apierr.NotFound("employee has no photo")
	}

	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("presign failed: " + err.Error())
	}
	return &v1.EmployeePhotoRes{URL: url, ExpiresIn: 30}, nil
}
