package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

func (s *positionCompensationService) FamilyList(ctx context.Context, req *v1.FamilyListReq) (*v1.FamilyListRes, error) {
	var items []v1.FamilyItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.Model(ctx, "tbl_employee_family").Where("employee_id", req.ID).All()
		if err != nil {
			return fmt.Errorf("family list: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.FamilyItem{
				ID:               row["id"].String(),
				FamilyType:       row["family_type"].String(),
				Name:             row["name"].String(),
				OtherName:        row["other_name"].String(),
				DateOfBirth:      row["date_of_birth"].String(),
				Telephone:        row["telephone"].String(),
				Job:              row["job"].String(),
				IsLivingTogether: row["is_living_together"].Bool(),
				IsTaxDependent:   row["is_tax_dependent"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyListRes{Data: items}, nil
}

func (s *positionCompensationService) FamilyCreate(ctx context.Context, req *v1.FamilyCreateReq) (*v1.FamilyCreateRes, error) {
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		_, err := dbkit.Model(ctx, "tbl_employee_family").Data(g.Map{
			"id":                 id,
			"employee_id":        req.ID,
			"family_type":        req.FamilyType,
			"name":               req.Name,
			"other_name":         nullableString(req.OtherName),
			"date_of_birth":      nullableString(req.DateOfBirth),
			"telephone":          nullableString(req.Telephone),
			"job":                nullableString(req.Job),
			"is_living_together": req.IsLivingTogether,
			"is_tax_dependent":   req.IsTaxDependent,
			"tenant_id":          reqctx.TenantID(ctx),
		}).Insert()
		if err != nil {
			return fmt.Errorf("add family member: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyCreateRes{ID: id}, nil
}

func (s *positionCompensationService) FamilyPatch(ctx context.Context, req *v1.FamilyPatchReq) (*v1.FamilyPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		patch := g.Map{}
		if req.FamilyType != nil {
			patch["family_type"] = *req.FamilyType
		}
		if req.Name != nil {
			patch["name"] = *req.Name
		}
		if req.OtherName != nil {
			patch["other_name"] = *req.OtherName
		}
		if req.DateOfBirth != nil {
			patch["date_of_birth"] = *req.DateOfBirth
		}
		if req.Telephone != nil {
			patch["telephone"] = *req.Telephone
		}
		if req.Job != nil {
			patch["job"] = *req.Job
		}
		if req.IsLivingTogether != nil {
			patch["is_living_together"] = *req.IsLivingTogether
		}
		if req.IsTaxDependent != nil {
			patch["is_tax_dependent"] = *req.IsTaxDependent
		}
		if len(patch) == 0 {
			return apierr.Validation("no fields to update")
		}
		_, err := dbkit.Model(ctx, "tbl_employee_family").Where("id", req.FamilyID).Where("employee_id", req.ID).Data(patch).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyPatchRes{ID: req.FamilyID}, nil
}

func (s *positionCompensationService) FamilyDelete(ctx context.Context, req *v1.FamilyDeleteReq) (*v1.FamilyDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_employee_family").Where("id", req.FamilyID).Where("employee_id", req.ID).Delete()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyDeleteRes{}, nil
}
