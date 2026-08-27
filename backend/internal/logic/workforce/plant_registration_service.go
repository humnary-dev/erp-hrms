package workforce

import (
	"context"
	"fmt"
	"path/filepath"
	"strings"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

type plantRegistrationService struct{}

func init() {
	service.RegisterPlantRegistration(&plantRegistrationService{})
}

func resolvePlant(ctx context.Context, tenantID, plantID string) (gdb.Record, error) {
	// 1. Direct UUID lookup if valid UUID format
	if _, err := uuid.Parse(plantID); err == nil {
		plant, err := dbkit.Model(ctx, "plants").Where("id", plantID).Where("tenant_id", tenantID).One()
		if err == nil && !plant.IsEmpty() {
			return plant, nil
		}
	}
	// 2. Code lookup (e.g. PP1, PP2, PU1, PU2)
	plant, err := dbkit.Model(ctx, "plants").Where("code", plantID).Where("tenant_id", tenantID).One()
	if err == nil && !plant.IsEmpty() {
		return plant, nil
	}
	// 3. Fallback for demo IDs (plt_1/plant-1 -> PP1, plt_2/plant-2 -> PP2)
	if plantID == "plt_1" || plantID == "plant-1" {
		plant, err = dbkit.Model(ctx, "plants").Where("tenant_id", tenantID).Where("code", "PP1").One()
		if err == nil && !plant.IsEmpty() {
			return plant, nil
		}
	} else if plantID == "plt_2" || plantID == "plant-2" {
		plant, err = dbkit.Model(ctx, "plants").Where("tenant_id", tenantID).Where("code", "PP2").One()
		if err == nil && !plant.IsEmpty() {
			return plant, nil
		}
	}
	return nil, apierr.NotFound("plant not found")
}

func (s *plantRegistrationService) UpdatePlant(ctx context.Context, req *v1.PlantUpdateReq) (*v1.PlantUpdateRes, error) {
	tenantID := reqctx.TenantID(ctx)

	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	_, err = dbkit.Model(ctx, "plants").Where("id", realPlantID).Where("tenant_id", tenantID).Data(g.Map{
		"code":                 req.Code,
		"name":                 req.Name,
		"address":              nullableString(req.Address),
		"timezone":             req.Timezone,
		"is_active":            req.IsActive,
		"authorized_headcount": req.AuthorizedHeadcount,
	}).Update()
	if err != nil {
		return nil, fmt.Errorf("update plant: %w", err)
	}

	return &v1.PlantUpdateRes{ID: realPlantID}, nil
}

func (s *plantRegistrationService) Get(ctx context.Context, req *v1.PlantRegistrationGetReq) (*v1.PlantRegistrationGetRes, error) {
	tenantID := reqctx.TenantID(ctx)

	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	row, err := dbkit.Model(ctx, "plant_registration").Where("plant_id", realPlantID).Where("tenant_id", tenantID).One()
	if err != nil {
		return nil, fmt.Errorf("load plant registration: %w", err)
	}
	if row.IsEmpty() {
		return &v1.PlantRegistrationGetRes{
			PlantID:   realPlantID,
			LegalName: plant["name"].String(),
		}, nil
	}

	var nationality *v1.RefBrief
	if natID := row["owner_nationality_id"].String(); natID != "" {
		refs, err := LookupRefs(ctx, "tbl_nationality", "name", "iso_code", []string{natID})
		if err == nil {
			if r, ok := refs[natID]; ok {
				nationality = toRefBrief(&r)
			}
		}
	}

	return &v1.PlantRegistrationGetRes{
		ID:                 row["id"].String(),
		PlantID:            row["plant_id"].String(),
		LegalName:          row["legal_name"].String(),
		NameKhmer:          row["name_khmer"].String(),
		NameChinese:        row["name_chinese"].String(),
		Address:            row["address"].String(),
		AddressKhmer:       row["address_khmer"].String(),
		LogoUrl:            row["logo"].String(),
		Tin:                row["tin"].String(),
		RegistrationNo:     row["registration_no"].String(),
		EnterpriseNature:   row["enterprise_nature"].String(),
		OwnerName:          row["owner_name"].String(),
		OwnerNationality:   nationality,
		OwnerSex:           row["owner_sex"].String(),
		GeneralManagerName: row["general_manager_name"].String(),
		FactoryManagerName: row["factory_manager_name"].String(),
		AccountantName:     row["accountant_name"].String(),
		HrManagerName:      row["hr_manager_name"].String(),
		BookKeeperName:     row["book_keeper_name"].String(),
		UpdatedAt:          row["updated_at"].String(),
	}, nil
}

func (s *plantRegistrationService) Put(ctx context.Context, req *v1.PlantRegistrationPutReq) (*v1.PlantRegistrationPutRes, error) {
	tenantID := reqctx.TenantID(ctx)
	userID := reqctx.UserID(ctx)

	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	data := g.Map{
		"tenant_id":            tenantID,
		"plant_id":             realPlantID,
		"legal_name":           req.LegalName,
		"name_khmer":           nullableString(req.NameKhmer),
		"name_chinese":         nullableString(req.NameChinese),
		"address":              nullableString(req.Address),
		"address_khmer":        nullableString(req.AddressKhmer),
		"logo":                 nullableString(req.LogoUrl),
		"tin":                  nullableString(req.Tin),
		"registration_no":      nullableString(req.RegistrationNo),
		"enterprise_nature":    nullableString(req.EnterpriseNature),
		"owner_name":           nullableString(req.OwnerName),
		"owner_nationality_id": nullableString(req.OwnerNationalityID),
		"owner_sex":            nullableString(req.OwnerSex),
		"general_manager_name": nullableString(req.GeneralManagerName),
		"factory_manager_name": nullableString(req.FactoryManagerName),
		"accountant_name":      nullableString(req.AccountantName),
		"hr_manager_name":       nullableString(req.HrManagerName),
		"book_keeper_name":     nullableString(req.BookKeeperName),
		"updated_by":           userID,
		"updated_at":           nowSQL(),
	}

	existing, err := dbkit.Model(ctx, "plant_registration").Where("plant_id", realPlantID).Where("tenant_id", tenantID).One()
	if err != nil {
		return nil, fmt.Errorf("check existing plant registration: %w", err)
	}

	var regID string
	if existing.IsEmpty() {
		regID = uuid.NewString()
		data["id"] = regID
		data["created_by"] = userID
		data["created_at"] = nowSQL()
		_, err := dbkit.Model(ctx, "plant_registration").Data(data).Insert()
		if err != nil {
			return nil, fmt.Errorf("create plant registration: %w", err)
		}
	} else {
		regID = existing["id"].String()
		_, err = dbkit.Model(ctx, "plant_registration").Where("plant_id", realPlantID).Where("tenant_id", tenantID).Data(data).Update()
		if err != nil {
			return nil, fmt.Errorf("update plant registration: %w", err)
		}
	}

	// Synchronize parent plant record in `plants` table (name, address, updated_at)
	parentData := g.Map{
		"updated_at": nowSQL(),
	}
	if req.LegalName != "" {
		parentData["name"] = req.LegalName
	}
	if req.Address != "" {
		parentData["address"] = req.Address
	}
	_, _ = dbkit.Model(ctx, "plants").Where("id", realPlantID).Where("tenant_id", tenantID).Data(parentData).Update()

	return &v1.PlantRegistrationPutRes{ID: regID}, nil
}

func (s *plantRegistrationService) UploadLogo(ctx context.Context, req *v1.PlantLogoUploadReq) (*v1.PlantLogoUploadRes, error) {
	tenantID := reqctx.TenantID(ctx)

	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	if req.File == nil {
		return nil, apierr.Validation("missing file upload")
	}

	contentType := req.File.Header.Get("Content-Type")
	if !strings.HasPrefix(contentType, "image/") {
		return nil, apierr.Validation("only image files are allowed for plant logo")
	}

	f, err := req.File.Open()
	if err != nil {
		return nil, fmt.Errorf("open uploaded file: %w", err)
	}
	defer f.Close()

	ext := filepath.Ext(req.File.Filename)
	if ext == "" {
		ext = ".jpg"
	}
	objectKey := fmt.Sprintf("tenants/%s/plants/%s/logo_%d%s", tenantID, realPlantID, time.Now().Unix(), ext)

	if _, err := storage.Upload(ctx, objectKey, f, req.File.Size, contentType); err != nil {
		return nil, fmt.Errorf("upload logo to object storage: %w", err)
	}

	// Update plant_registration record
	_, err = dbkit.Model(ctx, "plant_registration").Where("plant_id", realPlantID).Where("tenant_id", tenantID).Data(g.Map{
		"logo":       objectKey,
		"updated_by": reqctx.UserID(ctx),
		"updated_at": nowSQL(),
	}).Update()
	if err != nil {
		return nil, fmt.Errorf("save logo key to plant registration: %w", err)
	}

	return &v1.PlantLogoUploadRes{LogoUrl: objectKey}, nil
}

func (s *plantRegistrationService) GetLogo(ctx context.Context, req *v1.PlantLogoGetReq) (*v1.PlantLogoGetRes, error) {
	tenantID := reqctx.TenantID(ctx)

	plant, err := resolvePlant(ctx, tenantID, req.PlantID)
	if err != nil {
		return nil, err
	}
	realPlantID := plant["id"].String()

	row, err := dbkit.Model(ctx, "plant_registration").Where("plant_id", realPlantID).Where("tenant_id", tenantID).One()
	if err != nil {
		return nil, fmt.Errorf("load plant registration logo: %w", err)
	}
	if row.IsEmpty() || row["logo"].IsEmpty() {
		return nil, apierr.NotFound("plant logo not found")
	}

	objectKey := row["logo"].String()
	presignedURL, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, fmt.Errorf("generate presigned download url: %w", err)
	}

	return &v1.PlantLogoGetRes{
		Url:       presignedURL,
		ExpiresAt: time.Now().Add(30 * time.Second).Format(time.RFC3339),
	}, nil
}
