package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/errors/gcode"
	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

func (s *positionCompensationService) ContractList(ctx context.Context, req *v1.ContractHistoryListReq) (*v1.ContractHistoryListRes, error) {
	var items []v1.ContractHistoryItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		rows, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
			Where("employee_id", req.ID).
			OrderDesc("contract_from").
			All()
		if err != nil {
			return fmt.Errorf("contract history: %w", err)
		}

		contractIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			contractIDs = append(contractIDs, row["employment_contract_id"].String())
		}
		refs, err := LookupRefs(ctx, "tbl_employment_contract", "name", "code", contractIDs)
		if err != nil {
			return err
		}

		for _, row := range rows {
			otherName := row["other_name"].String()
			ref := refOptional(refs, row["employment_contract_id"].String())
			if otherName == "" && ref != nil {
				otherName = ref.OtherName
			}
			items = append(items, v1.ContractHistoryItem{
				ID:                 row["id"].String(),
				EmploymentContract: ref,
				ContractFrom:       row["contract_from"].String(),
				ContractTo:         row["contract_to"].String(),
				Duration:           row["duration"].Int(),
				Status:             row["status"].String(),
				BasicSalary:        row["basic_salary"].Float64(),
				OtherName:          otherName,
				CreatedAt:          row["created_at"].String(),
				ReportAttached:     row["report_file_url"].String() != "",
				ReportGeneratedAt:  row["report_generated_at"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.ContractHistoryListRes{Data: items}, nil
}

// InsertEmployeeContractInput carries the fields needed to insert one tbl_employee_contract row.
// Callers must already be inside a dbkit.Transaction.
type InsertEmployeeContractInput struct {
	EmployeeID           string
	EmploymentContractID string
	ContractFrom         string
	DurationMonths       int
	BasicSalary          float64
	OtherName            string
	SupersedePrevious    bool
	AutoPromoteWage      bool
}

// InsertEmployeeContract inserts one ACTIVE tbl_employee_contract row, optionally end-dating any
// prior ACTIVE row and optionally running MaybeAutoPromoteWage. Shared by manual ContractCreate and
// employee Create's initial hire contract row.
func InsertEmployeeContract(ctx context.Context, in InsertEmployeeContractInput) (id string, contractTo string, err error) {
	contractFrom := parseDateOrNow(in.ContractFrom)
	if in.DurationMonths > 0 {
		derived, err := DeriveContractEndDate(ctx, contractFrom, in.DurationMonths)
		if err != nil {
			return "", "", err
		}
		contractTo = derived.Format("2006-01-02")
	}

	id = uuid.NewString()
	data := g.Map{
		"id":                     id,
		"employee_id":            in.EmployeeID,
		"employment_contract_id": in.EmploymentContractID,
		"contract_from":          in.ContractFrom,
		"duration":               nullableIntZero(in.DurationMonths),
		"status":                 "ACTIVE",
		"basic_salary":           in.BasicSalary,
		"other_name":             in.OtherName,
		"created_by":             reqctx.UserID(ctx),
		"updated_by":             reqctx.UserID(ctx),
		"tenant_id":              reqctx.TenantID(ctx),
	}
	if contractTo != "" {
		data["contract_to"] = contractTo
	}
	if _, err := dbkit.Model(ctx, "tbl_employee_contract").Data(data).Insert(); err != nil {
		return "", "", fmt.Errorf("create contract: %w", err)
	}

	if in.SupersedePrevious {
		// End-dates any previously ACTIVE contract row for this employee — a new contract
		// supersedes the old one rather than the two coexisting as both ACTIVE.
		if _, err := dbkit.Model(ctx, "tbl_employee_contract").
			Where("employee_id", in.EmployeeID).
			Where("status", "ACTIVE").
			Where("id != ?", id).
			Data(g.Map{"status": "RENEWED", "updated_by": reqctx.UserID(ctx)}).
			Update(); err != nil {
			return "", "", fmt.Errorf("supersede previous contract: %w", err)
		}
	}

	if in.AutoPromoteWage {
		if err := MaybeAutoPromoteWage(ctx, in.EmployeeID, in.EmploymentContractID, contractFrom); err != nil {
			return "", "", err
		}
	}

	return id, contractTo, nil
}

func lookupEmploymentContractDefaultDuration(ctx context.Context, employmentContractID string) (int, error) {
	val, err := dbkit.Model(ctx, "tbl_employment_contract").
		Where("id", employmentContractID).
		Value("default_duration_months")
	if err != nil {
		return 0, fmt.Errorf("load employment contract default duration: %w", err)
	}
	if val.IsEmpty() || val.IsNil() {
		return 0, nil
	}
	return val.Int(), nil
}

func (s *positionCompensationService) ContractCreate(ctx context.Context, req *v1.ContractHistoryCreateReq) (*v1.ContractHistoryCreateRes, error) {
	var res v1.ContractHistoryCreateRes
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}

		id, contractTo, err := InsertEmployeeContract(ctx, InsertEmployeeContractInput{
			EmployeeID:           req.ID,
			EmploymentContractID: req.EmploymentContractID,
			ContractFrom:         req.ContractFrom,
			DurationMonths:       req.DurationMonths,
			BasicSalary:          req.BasicSalary,
			OtherName:            req.OtherName,
			SupersedePrevious:    true,
			AutoPromoteWage:      true,
		})
		if err != nil {
			return apierr.Validation(err.Error())
		}

		res = v1.ContractHistoryCreateRes{ID: id, ContractTo: contractTo}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func nullableIntZero(v int) any {
	if v == 0 {
		return nil
	}
	return v
}

func (s *positionCompensationService) EmploymentContractList(ctx context.Context, req *v1.EmploymentContractListReq) (*v1.EmploymentContractListRes, error) {
	out := []v1.EmploymentContractItem{}
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_employment_contract").
			Fields("id", "code", "name", "other_name", "default_duration_months", "default_basic_wage_monthly", "next_employment_contract_id", "is_active", "display_order", "template_id").
			OrderAsc("display_order").OrderAsc("code").All()
		if err != nil {
			return fmt.Errorf("employment contract list: %w", err)
		}

		// Pre-index names for next contract refs
		lookup := make(map[string]struct{ code, name string })
		for _, row := range rows {
			lookup[row["id"].String()] = struct{ code, name string }{
				code: row["code"].String(),
				name: row["name"].String(),
			}
		}

		templateIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			templateIDs = append(templateIDs, row["template_id"].String())
		}
		templateRefs, err := LookupRefs(ctx, "tbl_template", "name", "", templateIDs)
		if err != nil {
			return err
		}

		for _, row := range rows {
			item := v1.EmploymentContractItem{
				ID:                      row["id"].String(),
				Code:                    row["code"].String(),
				Name:                    row["name"].String(),
				OtherName:               row["other_name"].String(),
				DefaultDurationMonths:   row["default_duration_months"].Int(),
				DefaultBasicWageMonthly: row["default_basic_wage_monthly"].Float64(),
				IsActive:                row["is_active"].Bool(),
				DisplayOrder:            row["display_order"].Int(),
			}

			nextID := row["next_employment_contract_id"].String()
			if nextID != "" && nextID != "00000000-0000-0000-0000-000000000000" {
				item.NextEmploymentContractID = &nextID
				if ref, ok := lookup[nextID]; ok {
					item.NextContract = &v1.RefBrief{
						ID:   nextID,
						Code: ref.code,
						Name: ref.name,
					}
				}
			}

			if templateID := row["template_id"].String(); templateID != "" {
				item.TemplateID = templateID
				item.Template = refOptional(templateRefs, templateID)
			}

			out = append(out, item)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmploymentContractListRes{Data: out}, nil
}

// validateContractTemplateID confirms templateID (when non-empty) is an existing CONTRACT-type
// tbl_template row visible under the caller's RLS scope (i.e. belongs to this tenant) — the same
// check both EmploymentContractCreate and EmploymentContractPatch run before persisting a pick.
func validateContractTemplateID(ctx context.Context, templateID string) error {
	if templateID == "" {
		return nil
	}
	row, err := dbkit.Model(ctx, "tbl_template").Where("id", templateID).Where("type", "CONTRACT").One()
	if err != nil {
		return fmt.Errorf("validate template: %w", err)
	}
	if row.IsEmpty() {
		return apierr.Validation("template_id must reference an existing CONTRACT-type document template")
	}
	return nil
}

func (s *positionCompensationService) EmploymentContractCreate(ctx context.Context, req *v1.EmploymentContractCreateReq) (*v1.EmploymentContractCreateRes, error) {
	var createdID string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := validateContractTemplateID(ctx, req.TemplateID); err != nil {
			return err
		}

		tenantID := reqctx.TenantID(ctx)

		data := g.Map{
			"tenant_id":                  tenantID,
			"code":                       req.Code,
			"name":                       req.Name,
			"other_name":                  req.OtherName,
			"default_duration_months":    nullableIntZero(req.DefaultDurationMonths),
			"default_basic_wage_monthly": req.DefaultBasicWageMonthly,
			"is_active":                  req.IsActive,
			"display_order":              req.DisplayOrder,
			"updated_at":                 gtime.Now(),
		}

		if req.NextEmploymentContractID != nil && *req.NextEmploymentContractID != "" {
			data["next_employment_contract_id"] = *req.NextEmploymentContractID
		}
		if req.TemplateID != "" {
			data["template_id"] = req.TemplateID
		}

		res, err := dbkit.Model(ctx, "tbl_employment_contract").Data(data).Insert()
		if err != nil {
			return fmt.Errorf("employment contract create: %w", err)
		}
		id, err := res.LastInsertId()
		if err == nil && id > 0 {
			createdID = fmt.Sprintf("%d", id)
		} else {
			// Select by tenant and code to fetch generated UUID
			row, err := dbkit.Model(ctx, "tbl_employment_contract").Where("tenant_id", tenantID).Where("code", req.Code).One()
			if err == nil && !row.IsEmpty() {
				createdID = row["id"].String()
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmploymentContractCreateRes{ID: createdID}, nil
}

func (s *positionCompensationService) EmploymentContractPatch(ctx context.Context, req *v1.EmploymentContractPatchReq) (*v1.EmploymentContractPatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if req.TemplateID != nil {
			if err := validateContractTemplateID(ctx, *req.TemplateID); err != nil {
				return err
			}
		}

		tenantID := reqctx.TenantID(ctx)
		patch := g.Map{
			"updated_at": gtime.Now(),
		}

		if req.Code != nil {
			patch["code"] = *req.Code
		}
		if req.Name != nil {
			patch["name"] = *req.Name
		}
		if req.OtherName != nil {
			patch["other_name"] = *req.OtherName
		}
		if req.DefaultDurationMonths != nil {
			patch["default_duration_months"] = nullableIntZero(*req.DefaultDurationMonths)
		}
		if req.DefaultBasicWageMonthly != nil {
			patch["default_basic_wage_monthly"] = *req.DefaultBasicWageMonthly
		}
		if req.NextEmploymentContractID != nil {
			if *req.NextEmploymentContractID == "" {
				patch["next_employment_contract_id"] = nil
			} else {
				patch["next_employment_contract_id"] = *req.NextEmploymentContractID
			}
		}
		if req.TemplateID != nil {
			if *req.TemplateID == "" {
				patch["template_id"] = nil
			} else {
				patch["template_id"] = *req.TemplateID
			}
		}
		if req.IsActive != nil {
			patch["is_active"] = *req.IsActive
		}
		if req.DisplayOrder != nil {
			patch["display_order"] = *req.DisplayOrder
		}

		_, err := dbkit.Model(ctx, "tbl_employment_contract").
			Where("id", req.ID).
			Where("tenant_id", tenantID).
			Data(patch).
			Update()
		if err != nil {
			return fmt.Errorf("employment contract patch: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmploymentContractPatchRes{ID: req.ID}, nil
}

func (s *positionCompensationService) EmploymentContractDelete(ctx context.Context, req *v1.EmploymentContractDeleteReq) (*v1.EmploymentContractDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)

		// Check if referenced by active employees
		empCount, err := dbkit.Model(ctx, "employees").
			Where("employment_contract_id", req.ID).
			Where("tenant_id", tenantID).
			Count()
		if err != nil {
			return err
		}
		if empCount > 0 {
			return gerror.NewCode(gcode.CodeBusinessValidationFailed, fmt.Sprintf("cannot delete employment contract: %d employees currently assigned", empCount))
		}

		// Check if referenced in contract history
		contractCount, err := dbkit.Model(ctx, "tbl_employee_contract").
			Where("employment_contract_id", req.ID).
			Where("tenant_id", tenantID).
			Count()
		if err != nil {
			return err
		}
		if contractCount > 0 {
			return gerror.NewCode(gcode.CodeBusinessValidationFailed, fmt.Sprintf("cannot delete employment contract: %d historical contract records reference this type", contractCount))
		}

		_, err = dbkit.Model(ctx, "tbl_employment_contract").
			Where("id", req.ID).
			Where("tenant_id", tenantID).
			Delete()
		if err != nil {
			return fmt.Errorf("employment contract delete: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmploymentContractDeleteRes{ID: req.ID}, nil
}


