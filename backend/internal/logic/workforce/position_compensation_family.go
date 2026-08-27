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
		// Record-level (mirrors bank-account ADD): related-table rows aren't DiffAndLog'd into
		// employees.* field names; the audit trail still gets a row keyed to the employee.
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionUpdate,
			fmt.Sprintf("family member added: id=%s type=%s", id, req.FamilyType))
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyCreateRes{ID: id}, nil
}

func (s *positionCompensationService) FamilyPatch(ctx context.Context, req *v1.FamilyPatchReq) (*v1.FamilyPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		before, err := dbkit.Model(ctx, "tbl_employee_family").
			Where("id", req.FamilyID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("family patch: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("family member not found")
		}

		patch := g.Map{}
		newValues := map[string]any{}
		// Prefixed field names keep family columns distinct from employees.* in the audit viewer
		// (e.g. family.name vs full_name). telephone stays unprefixed so audit.LogFieldChange's
		// EncryptedFields check still encrypts the PII value at rest in employee_audit_log.
		if req.FamilyType != nil {
			patch["family_type"] = *req.FamilyType
			newValues["family.family_type"] = *req.FamilyType
		}
		if req.Name != nil {
			patch["name"] = *req.Name
			newValues["family.name"] = *req.Name
		}
		if req.OtherName != nil {
			patch["other_name"] = *req.OtherName
			newValues["family.other_name"] = *req.OtherName
		}
		if req.DateOfBirth != nil {
			patch["date_of_birth"] = *req.DateOfBirth
			newValues["family.date_of_birth"] = *req.DateOfBirth
		}
		if req.Telephone != nil {
			patch["telephone"] = *req.Telephone
			newValues["telephone"] = *req.Telephone
		}
		if req.Job != nil {
			patch["job"] = *req.Job
			newValues["family.job"] = *req.Job
		}
		if req.IsLivingTogether != nil {
			patch["is_living_together"] = *req.IsLivingTogether
			newValues["family.is_living_together"] = *req.IsLivingTogether
		}
		if req.IsTaxDependent != nil {
			patch["is_tax_dependent"] = *req.IsTaxDependent
			newValues["family.is_tax_dependent"] = *req.IsTaxDependent
		}
		if len(patch) == 0 {
			return apierr.Validation("no fields to update")
		}
		if _, err := dbkit.Model(ctx, "tbl_employee_family").
			Where("id", req.FamilyID).Where("employee_id", req.ID).Data(patch).Update(); err != nil {
			return err
		}

		oldValues := map[string]any{}
		for auditField := range newValues {
			col := strings.TrimPrefix(auditField, "family.")
			oldValues[auditField] = before[col].String()
		}
		return audit.DiffAndLog(ctx, req.ID, oldValues, newValues, "family_id="+req.FamilyID)
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyPatchRes{ID: req.FamilyID}, nil
}

func (s *positionCompensationService) FamilyDelete(ctx context.Context, req *v1.FamilyDeleteReq) (*v1.FamilyDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		before, err := dbkit.Model(ctx, "tbl_employee_family").
			Where("id", req.FamilyID).Where("employee_id", req.ID).One()
		if err != nil {
			return fmt.Errorf("family delete: load current: %w", err)
		}
		if before.IsEmpty() {
			return apierr.NotFound("family member not found")
		}
		if _, err := dbkit.Model(ctx, "tbl_employee_family").
			Where("id", req.FamilyID).Where("employee_id", req.ID).Delete(); err != nil {
			return err
		}
		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionUpdate,
			fmt.Sprintf("family member removed: id=%s type=%s", req.FamilyID, before["family_type"].String()))
	})
	if err != nil {
		return nil, err
	}
	return &v1.FamilyDeleteRes{}, nil
}
