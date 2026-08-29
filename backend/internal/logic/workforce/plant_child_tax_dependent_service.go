package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type plantChildTaxDependentService struct{}

func init() {
	service.RegisterPlantChildTaxDependent(&plantChildTaxDependentService{})
}

func (s *plantChildTaxDependentService) Get(ctx context.Context, req *v1.PlantChildTaxDependentGetReq) (*v1.PlantChildTaxDependentGetRes, error) {
	res := &v1.PlantChildTaxDependentGetRes{MaxAge: DefaultChildTaxDependentMaxAge}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()
		res.PlantID = realPlantID

		row, err := dbkit.Model(ctx, "plant_child_tax_dependent_setting").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			One()
		if err != nil {
			return fmt.Errorf("load plant child tax dependent setting: %w", err)
		}
		if !row.IsEmpty() {
			res.MaxAge = row["max_age"].Int()
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func (s *plantChildTaxDependentService) Put(ctx context.Context, req *v1.PlantChildTaxDependentPutReq) (*v1.PlantChildTaxDependentPutRes, error) {
	res := &v1.PlantChildTaxDependentPutRes{MaxAge: req.MaxAge}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		userID := reqctx.UserID(ctx)
		plant, err := resolvePlant(ctx, tenantID, req.PlantID)
		if err != nil {
			return err
		}
		realPlantID := plant["id"].String()
		res.PlantID = realPlantID

		current, err := dbkit.Model(ctx, "plant_child_tax_dependent_setting").
			Where("plant_id", realPlantID).
			Where("tenant_id", tenantID).
			One()
		if err != nil {
			return fmt.Errorf("load current plant child tax dependent setting: %w", err)
		}

		data := g.Map{
			"max_age":    req.MaxAge,
			"updated_at": nowSQL(),
			"updated_by": userID,
		}
		if current.IsEmpty() {
			data["plant_id"] = realPlantID
			data["tenant_id"] = tenantID
			if _, err := dbkit.Model(ctx, "plant_child_tax_dependent_setting").Data(data).Insert(); err != nil {
				return fmt.Errorf("insert plant child tax dependent setting: %w", err)
			}
			return nil
		}

		if _, err := dbkit.Model(ctx, "plant_child_tax_dependent_setting").
			Where("id", current["id"].String()).
			Data(data).
			Update(); err != nil {
			return fmt.Errorf("update plant child tax dependent setting: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func resolvePlantChildTaxDependentMaxAge(ctx context.Context, plantID string) (int, error) {
	if plantID == "" {
		return DefaultChildTaxDependentMaxAge, nil
	}
	row, err := dbkit.Model(ctx, "plant_child_tax_dependent_setting").
		Where("plant_id", plantID).
		Where("tenant_id", reqctx.TenantID(ctx)).
		One()
	if err != nil {
		return 0, fmt.Errorf("load plant child tax dependent max age: %w", err)
	}
	if row.IsEmpty() {
		return DefaultChildTaxDependentMaxAge, nil
	}
	return row["max_age"].Int(), nil
}
