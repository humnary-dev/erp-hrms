package workforce

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

func (s *positionCompensationService) EmployeePaymentSettingList(ctx context.Context, req *v1.EmployeePaymentSettingListReq) (*v1.EmployeePaymentSettingListRes, error) {
	var items []v1.EmployeePaymentSettingItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_payment_setting"), "employee_id").
			Where("employee_id", req.ID).
			OrderDesc("valid_from").
			All()
		if err != nil {
			return fmt.Errorf("payment settings: %w", err)
		}

		settingIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			settingIDs = append(settingIDs, row["payment_setting_id"].String())
		}
		refs, err := LookupRefs(ctx, "tbl_payment_setting", "name", "code", settingIDs)
		if err != nil {
			return err
		}
		for _, row := range rows {
			items = append(items, v1.EmployeePaymentSettingItem{
				ID:             row["id"].String(),
				PaymentSetting: refOptional(refs, row["payment_setting_id"].String()),
				Value:          row["value"].Float64(),
				ValidFrom:      row["valid_from"].String(),
				ValidTo:        row["valid_to"].String(),
				ApprovedBy:     row["approved_by"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeePaymentSettingListRes{Data: items}, nil
}

func (s *positionCompensationService) EmployeePaymentSettingCreate(ctx context.Context, req *v1.EmployeePaymentSettingCreateReq) (*v1.EmployeePaymentSettingCreateRes, error) {
	var newID string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}
		if err := AssignPaymentSetting(ctx, PaymentSettingAssignment{
			EmployeeID:       req.ID,
			PaymentSettingID: req.PaymentSettingID,
			Value:            req.Value,
			ValidFrom:        parseDateOrNow(req.ValidFrom),
			ChangeReason:     req.ChangeReason,
			ApprovedBy:       req.ApprovedBy,
		}); err != nil {
			return apierr.Validation(err.Error())
		}
		id, err := dbkit.Model(ctx, "tbl_employee_payment_setting").
			Where("employee_id", req.ID).
			Where("payment_setting_id", req.PaymentSettingID).
			WhereNull("valid_to").
			Value("id")
		if err != nil {
			return err
		}
		newID = id.String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeePaymentSettingCreateRes{ID: newID}, nil
}

func (s *positionCompensationService) EmployeePaymentSettingEnd(ctx context.Context, req *v1.EmployeePaymentSettingEndReq) (*v1.EmployeePaymentSettingEndRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_employee_payment_setting").Where("id", req.SettingID).Where("employee_id", req.ID).One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return apierr.NotFound("payment setting assignment not found")
		}
		if _, err = dbkit.Model(ctx, "tbl_employee_payment_setting").Where("id", req.SettingID).
			Data(g.Map{"valid_to": req.ValidTo}).Update(); err != nil {
			return err
		}
		// AssignPaymentSetting already DiffAndLog's new assignments; ending one must leave a trail too.
		return audit.LogFieldChange(ctx, req.ID, consts.AuditActionUpdate, "payment_setting",
			row["value"].String(), "ended:"+req.ValidTo,
			fmt.Sprintf("assignment %s ended (payment_setting_id=%s)", req.SettingID, row["payment_setting_id"].String()))
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeePaymentSettingEndRes{ID: req.SettingID}, nil
}

func (s *positionCompensationService) PaymentSettingList(ctx context.Context, req *v1.PaymentSettingListReq) (*v1.PaymentSettingListRes, error) {
	var items []v1.PaymentSettingCatalogItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_payment_setting").OrderAsc("display_order").All()
		if err != nil {
			return fmt.Errorf("payment setting catalog: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.PaymentSettingCatalogItem{
				ID:             row["id"].String(),
				Code:           row["code"].String(),
				Name:           row["name"].String(),
				Category:       row["category"].String(),
				CalcType:       row["calc_type"].String(),
				IsRequired:     row["is_required"].Bool(),
				FormulaVersion: row["formula_version"].Int(),
				IsActive:       row["is_active"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PaymentSettingListRes{Data: items}, nil
}

func toFormulaTestCases(dtos []v1.FormulaTestCaseDTO) []FormulaTestCase {
	out := make([]FormulaTestCase, len(dtos))
	for i, d := range dtos {
		out[i] = FormulaTestCase{Context: d.Context, BaseValue: d.BaseValue, Expected: d.Expected}
	}
	return out
}

func (s *positionCompensationService) PaymentSettingCreate(ctx context.Context, req *v1.PaymentSettingCreateReq) (*v1.PaymentSettingCreateRes, error) {
	var newID string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{
			"code":            req.Code,
			"name":            req.Name,
			"category":        req.Category,
			"calc_type":       req.CalcType,
			"is_required":     req.IsRequired,
			"display_order":   req.DisplayOrder,
			"is_active":       true,
			"formula_version": 1,
			"updated_by":      reqctx.UserID(ctx),
			"tenant_id":       reqctx.TenantID(ctx),
		}
		if req.CalcType == "FORMULA" {
			if err := ValidateFormulaEdit(req.Formula, toFormulaTestCases(req.FormulaTestCases), reqctx.UserID(ctx), req.ApprovedBy); err != nil {
				return apierr.Validation(err.Error())
			}
			testCasesJSON, _ := json.Marshal(req.FormulaTestCases)
			data["formula"] = req.Formula
			data["formula_test_cases"] = string(testCasesJSON)
			data["formula_approved_by"] = req.ApprovedBy
			data["formula_approved_at"] = nowSQL()
		}
		if _, err := dbkit.Model(ctx, "tbl_payment_setting").Data(data).Insert(); err != nil {
			return fmt.Errorf("create payment setting: %w", err)
		}
		id, err := dbkit.Model(ctx, "tbl_payment_setting").Where("code", req.Code).Value("id")
		if err != nil {
			return err
		}
		newID = id.String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PaymentSettingCreateRes{ID: newID}, nil
}

func (s *positionCompensationService) PaymentSettingPatch(ctx context.Context, req *v1.PaymentSettingPatchReq) (*v1.PaymentSettingPatchRes, error) {
	var version int
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if req.Formula != nil {
			if err := UpdateFormula(ctx, req.ID, *req.Formula, toFormulaTestCases(req.FormulaTestCases), req.ApprovedBy); err != nil {
				return apierr.Validation(err.Error())
			}
		}
		patch := g.Map{}
		if req.Name != nil {
			patch["name"] = *req.Name
		}
		if req.IsActive != nil {
			patch["is_active"] = *req.IsActive
		}
		if len(patch) > 0 {
			patch["updated_by"] = reqctx.UserID(ctx)
			if _, err := dbkit.Model(ctx, "tbl_payment_setting").Where("id", req.ID).Data(patch).Update(); err != nil {
				return fmt.Errorf("patch payment setting: %w", err)
			}
		}
		v, err := dbkit.Model(ctx, "tbl_payment_setting").Where("id", req.ID).Value("formula_version")
		if err != nil {
			return err
		}
		version = v.Int()
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.PaymentSettingPatchRes{ID: req.ID, FormulaVersion: version}, nil
}
