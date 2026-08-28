package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type employeeUnionBoardFilters struct {
	UnionID          string
	DateOfJoinedFrom string
	DateOfJoinedTo   string
	IncludeInactive  bool
	Search           string
	EmployeeIDs      []string
}

var employeeUnionBoardListColumns = []string{
	"eu.id",
	"eu.employee_id",
	"eu.union_id",
	"eu.date_of_joined",
	"eu.dis_active",
	"e.emp_code",
	"e.full_name",
	"e.preferred_name",
	"e.department_id",
	"e.plant_id",
	"u.local_no",
	"u.contribute_fee",
}

func applyEmployeeUnionBoardFilters(ctx context.Context, f employeeUnionBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "tbl_employee_union eu").
		InnerJoin("employees e", "e.id = eu.employee_id").
		InnerJoin("tbl_union u", "u.id = eu.union_id").
		Where("e.is_archived", false)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "eu.employee_id")

	if !f.IncludeInactive {
		base = base.Where("eu.dis_active", true)
	}
	if f.UnionID != "" {
		base = base.Where("eu.union_id", f.UnionID)
	}
	if f.DateOfJoinedFrom != "" && f.DateOfJoinedTo != "" {
		base = base.Where("eu.date_of_joined >= ? AND eu.date_of_joined <= ?", f.DateOfJoinedFrom, f.DateOfJoinedTo)
	} else if f.DateOfJoinedFrom != "" {
		base = base.Where("eu.date_of_joined >= ?", f.DateOfJoinedFrom)
	} else if f.DateOfJoinedTo != "" {
		base = base.Where("eu.date_of_joined <= ?", f.DateOfJoinedTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("eu.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ? OR u.name ILIKE ? OR u.local_no ILIKE ?)",
			like, like, like, like, like)
	}
	return base
}

func mapEmployeeUnionBoardListRows(ctx context.Context, rows gdb.Result) ([]v1.EmployeeUnionBoardListItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	plantRefs, err := LookupRefs(ctx, "plants", "name", "code", collectColumn(rows, "plant_id"))
	if err != nil {
		return nil, err
	}
	unionRefs, err := LookupRefs(ctx, "tbl_union", "name", "", collectColumn(rows, "union_id"))
	if err != nil {
		return nil, err
	}

	items := make([]v1.EmployeeUnionBoardListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.EmployeeUnionBoardListItem{
			ID:            row["id"].String(),
			EmployeeID:    row["employee_id"].String(),
			EmpCode:       row["emp_code"].String(),
			FullName:      row["full_name"].String(),
			PreferredName: row["preferred_name"].String(),
			Department:    refOptional(deptRefs, row["department_id"].String()),
			Plant:         refOptional(plantRefs, row["plant_id"].String()),
			Union:         refOptional(unionRefs, row["union_id"].String()),
			LocalNo:       row["local_no"].String(),
			DateOfJoined:  row["date_of_joined"].String(),
			IsActive:      row["dis_active"].Bool(),
			ContributeFee: row["contribute_fee"].Float64(),
		})
	}
	return items, nil
}

func (s *positionCompensationService) EmployeeUnionBoardList(ctx context.Context, req *v1.EmployeeUnionBoardListReq) (*v1.EmployeeUnionBoardListRes, error) {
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

	filters := employeeUnionBoardFilters{
		UnionID:          req.UnionID,
		DateOfJoinedFrom: req.DateOfJoinedFrom,
		DateOfJoinedTo:   req.DateOfJoinedTo,
		IncludeInactive:  req.IncludeInactive,
		Search:           req.Search,
	}

	var (
		total int
		items []v1.EmployeeUnionBoardListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeUnionBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count employee unions: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(employeeUnionBoardListColumns).
			OrderDesc("eu.date_of_joined").
			OrderDesc("eu.id").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list employee unions: %w", err)
		}

		mapped, err := mapEmployeeUnionBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.EmployeeUnionBoardListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
