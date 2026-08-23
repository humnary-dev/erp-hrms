package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type employeeCodeSettingsService struct{}

func init() {
	service.RegisterEmployeeCodeSettings(&employeeCodeSettingsService{})
}

func (s *employeeCodeSettingsService) Get(ctx context.Context, req *v1.EmployeeCodeConfigGetReq) (*v1.EmployeeCodeConfigGetRes, error) {
	var res v1.EmployeeCodeConfigGetRes
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		cfg, err := loadEmployeeCodeConfig(ctx)
		if err != nil {
			return err
		}
		res = v1.EmployeeCodeConfigGetRes{
			Scheme:                    cfg.Scheme,
			StaticPrefix:              cfg.StaticPrefix,
			NumberDigitLength:         cfg.NumberDigitLength,
			Separator:                 cfg.Separator,
			TransferLineChangeEmpCode: cfg.TransferLineChangeEmpCode,
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &res, nil
}

func (s *employeeCodeSettingsService) Put(ctx context.Context, req *v1.EmployeeCodeConfigPutReq) (*v1.EmployeeCodeConfigPutRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		tenantID := reqctx.TenantID(ctx)
		data := g.Map{
			"tenant_id":                     tenantID,
			"scheme":                        req.Scheme,
			"static_prefix":                 nullableString(req.StaticPrefix),
			"number_digit_length":           req.NumberDigitLength,
			"separator":                     defaultString(req.Separator, "-"),
			"transfer_line_change_emp_code": req.TransferLineChangeEmpCode,
			"updated_by":                    reqctx.UserID(ctx),
			"updated_at":                    nowSQL(),
		}
		existing, err := dbkit.Model(ctx, "employee_code_config").Where("tenant_id", tenantID).One()
		if err != nil {
			return fmt.Errorf("employee code settings: load existing: %w", err)
		}
		if existing.IsEmpty() {
			_, err = dbkit.Model(ctx, "employee_code_config").Data(data).Insert()
		} else {
			_, err = dbkit.Model(ctx, "employee_code_config").Where("tenant_id", tenantID).Data(data).Update()
		}
		if err != nil {
			return fmt.Errorf("employee code settings: save: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeCodeConfigPutRes{}, nil
}

func (s *employeeCodeSettingsService) History(ctx context.Context, req *v1.EmployeeCodeHistoryReq) (*v1.EmployeeCodeHistoryRes, error) {
	var items []v1.EmployeeCodeHistoryItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "employee_code_history"), "employee_id")
		rows, err := m.Where("employee_id", req.ID).OrderDesc("valid_from").All()
		if err != nil {
			return fmt.Errorf("code history: %w", err)
		}
		if rows.IsEmpty() {
			return apierr.NotFound("no code history for this employee")
		}

		lineIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			lineIDs = append(lineIDs, row["line_id"].String())
		}
		lineRefs, err := LookupRefs(ctx, "production_lines", "name", "code", lineIDs)
		if err != nil {
			return err
		}
		for _, row := range rows {
			var line *v1.RefBrief
			if lineID := row["line_id"].String(); lineID != "" {
				if r, ok := lineRefs[lineID]; ok {
					line = toRefBrief(&r)
				}
			}
			items = append(items, v1.EmployeeCodeHistoryItem{
				EmpCode:      row["emp_code"].String(),
				Line:         line,
				ValidFrom:    row["valid_from"].String(),
				ValidTo:      row["valid_to"].String(),
				ChangeReason: row["change_reason"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeCodeHistoryRes{Data: items}, nil
}
