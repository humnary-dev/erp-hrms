package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type employeeContractBoardFilters struct {
	Status           string
	ContractTypeID   string
	ContractFromFrom string
	ContractFromTo   string
	ContractToFrom   string
	ContractToTo     string
	Search           string
	EmployeeIDs      []string
}

var employeeContractBoardListColumns = []string{
	"c.id",
	"c.employee_id",
	"c.contract_from",
	"c.contract_to",
	"c.duration",
	"c.status",
	"c.basic_salary",
	"c.employment_contract_id",
	"e.emp_code",
	"e.full_name",
	"e.preferred_name",
	"e.department_id",
	"e.line_id",
	"e.plant_id",
	"e.position_id",
}

func applyEmployeeContractBoardFilters(ctx context.Context, f employeeContractBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "tbl_employee_contract c").
		InnerJoin("employees e", "e.id = c.employee_id").
		LeftJoin("tbl_employment_contract tc", "tc.id = c.employment_contract_id").
		Where("e.is_archived", false)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "c.employee_id")

	if f.Status != "" {
		base = base.Where("c.status", f.Status)
	}
	if f.ContractTypeID != "" {
		base = base.Where("c.employment_contract_id", f.ContractTypeID)
	}
	if f.ContractFromFrom != "" && f.ContractFromTo != "" {
		base = base.Where("c.contract_from >= ? AND c.contract_from <= ?", f.ContractFromFrom, f.ContractFromTo)
	} else if f.ContractFromFrom != "" {
		base = base.Where("c.contract_from >= ?", f.ContractFromFrom)
	} else if f.ContractFromTo != "" {
		base = base.Where("c.contract_from <= ?", f.ContractFromTo)
	}
	if f.ContractToFrom != "" && f.ContractToTo != "" {
		base = base.Where("c.contract_to >= ? AND c.contract_to <= ?", f.ContractToFrom, f.ContractToTo)
	} else if f.ContractToFrom != "" {
		base = base.Where("c.contract_to >= ?", f.ContractToFrom)
	} else if f.ContractToTo != "" {
		base = base.Where("c.contract_to <= ?", f.ContractToTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("c.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ? OR tc.name ILIKE ? OR tc.code ILIKE ?)",
			like, like, like, like, like)
	}
	return base
}

func mapEmployeeContractBoardListRows(ctx context.Context, rows gdb.Result) ([]v1.EmployeeContractBoardListItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	lineRefs, err := LookupRefs(ctx, "production_lines", "name", "code", collectColumn(rows, "line_id"))
	if err != nil {
		return nil, err
	}
	plantRefs, err := LookupRefs(ctx, "plants", "name", "code", collectColumn(rows, "plant_id"))
	if err != nil {
		return nil, err
	}
	positionRefs, err := LookupRefs(ctx, "tbl_position", "name", "", collectColumn(rows, "position_id"))
	if err != nil {
		return nil, err
	}
	contractTypeRefs, err := LookupRefs(ctx, "tbl_employment_contract", "name", "code", collectColumn(rows, "employment_contract_id"))
	if err != nil {
		return nil, err
	}

	items := make([]v1.EmployeeContractBoardListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.EmployeeContractBoardListItem{
			ID:            row["id"].String(),
			EmployeeID:    row["employee_id"].String(),
			EmpCode:       row["emp_code"].String(),
			FullName:      row["full_name"].String(),
			PreferredName: row["preferred_name"].String(),
			Department:    refOptional(deptRefs, row["department_id"].String()),
			Line:          refOptional(lineRefs, row["line_id"].String()),
			Plant:         refOptional(plantRefs, row["plant_id"].String()),
			Position:      refOptional(positionRefs, row["position_id"].String()),
			ContractType:  refOptional(contractTypeRefs, row["employment_contract_id"].String()),
			ContractFrom:  row["contract_from"].String(),
			ContractTo:    row["contract_to"].String(),
			Duration:      row["duration"].Int(),
			Status:        row["status"].String(),
			BasicSalary:   row["basic_salary"].Float64(),
		})
	}
	return items, nil
}

func (s *positionCompensationService) EmployeeContractBoardList(ctx context.Context, req *v1.EmployeeContractBoardListReq) (*v1.EmployeeContractBoardListRes, error) {
	page := req.Page
	if page < 1 {
		page = 1
	}
	pageSize := req.PageSize
	if pageSize < 1 {
		pageSize = 50
	}
	if pageSize > 200 {
		pageSize = 200
	}

	filters := employeeContractBoardFilters{
		Status:           req.Status,
		ContractTypeID:   req.ContractTypeID,
		ContractFromFrom: req.ContractFromFrom,
		ContractFromTo:   req.ContractFromTo,
		ContractToFrom:   req.ContractToFrom,
		ContractToTo:     req.ContractToTo,
		Search:           req.Search,
	}

	var (
		total int
		items []v1.EmployeeContractBoardListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeContractBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count employee contract board: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(employeeContractBoardListColumns).
			OrderDesc("c.contract_from").
			OrderAsc("e.emp_code").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list employee contract board: %w", err)
		}

		mapped, err := mapEmployeeContractBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.EmployeeContractBoardListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
