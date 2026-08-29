package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// transferBoardFilters is shared by the list, export, and report endpoints so all three read the
// exact same set of rows for a given set of filters (transfer_board_export.go's Export/Report
// build this from their own request fields and call applyTransferBoardFilters/mapTransferListRows
// below, rather than re-deriving the query).
type transferBoardFilters struct {
	TransferDateFrom   string
	TransferDateTo     string
	FromDepartmentID   string
	FromLineID         string
	TargetDepartmentID string
	TargetLineID       string
	Search             string
	EmployeeIDs        []string
}

// transferListColumns are the columns every one of list/export/report selects — both the TRANSFER
// row itself (t.*) and, via a self-join, the employee's immediately-prior position_history row
// (p.*), which is how the "from" side is reconstructed: ApplyPositionChange
// (effectivedating.go:69-114) closes the previous open row with valid_to = new_row.valid_from - 1
// day before inserting the new one, so that closed row is always exactly one day before this
// TRANSFER row's valid_from.
var transferListColumns = []string{
	"t.id",
	"t.employee_id",
	"t.valid_from AS transfer_date",
	"t.created_at",
	"t.plant_id AS to_plant_id",
	"t.department_id AS to_department_id",
	"t.line_id AS to_line_id",
	"p.plant_id AS from_plant_id",
	"p.department_id AS from_department_id",
	"p.line_id AS from_line_id",
	"e.emp_code",
	"e.full_name",
	"e.preferred_name",
}

func applyTransferBoardFilters(ctx context.Context, f transferBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "position_history t").
		InnerJoin("employees e", "e.id = t.employee_id").
		LeftJoin("position_history p", "p.employee_id = t.employee_id AND p.valid_to = t.valid_from - INTERVAL '1 day'").
		Where("t.change_reason", ChangeReasonTransfer).
		Where("e.is_archived", false)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "t.employee_id")

	if f.FromDepartmentID != "" {
		base = base.Where("p.department_id", f.FromDepartmentID)
	}
	if f.FromLineID != "" {
		base = base.Where("p.line_id", f.FromLineID)
	}
	if f.TargetDepartmentID != "" {
		base = base.Where("t.department_id", f.TargetDepartmentID)
	}
	if f.TargetLineID != "" {
		base = base.Where("t.line_id", f.TargetLineID)
	}
	if f.TransferDateFrom != "" && f.TransferDateTo != "" {
		base = base.Where("t.valid_from >= ? AND t.valid_from <= ?", f.TransferDateFrom, f.TransferDateTo)
	} else if f.TransferDateFrom != "" {
		base = base.Where("t.valid_from >= ?", f.TransferDateFrom)
	} else if f.TransferDateTo != "" {
		base = base.Where("t.valid_from <= ?", f.TransferDateTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("t.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ?)", like, like, like)
	}
	return base
}

func mapTransferListRows(ctx context.Context, rows gdb.Result) ([]v1.TransferListItem, error) {
	ids := make([]string, 0, len(rows)*3)
	ids = append(ids, collectColumn(rows, "to_department_id")...)
	ids = append(ids, collectColumn(rows, "from_department_id")...)
	deptIDs := ids

	ids = make([]string, 0, len(rows)*2)
	ids = append(ids, collectColumn(rows, "to_line_id")...)
	ids = append(ids, collectColumn(rows, "from_line_id")...)
	lineIDs := ids

	ids = make([]string, 0, len(rows)*2)
	ids = append(ids, collectColumn(rows, "to_plant_id")...)
	ids = append(ids, collectColumn(rows, "from_plant_id")...)
	plantIDs := ids

	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", deptIDs)
	if err != nil {
		return nil, err
	}
	lineRefs, err := LookupRefs(ctx, "production_lines", "name", "code", lineIDs)
	if err != nil {
		return nil, err
	}
	plantRefs, err := LookupRefs(ctx, "plants", "name", "code", plantIDs)
	if err != nil {
		return nil, err
	}

	items := make([]v1.TransferListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.TransferListItem{
			ID:             row["id"].String(),
			EmployeeID:     row["employee_id"].String(),
			EmpCode:        row["emp_code"].String(),
			FullName:       row["full_name"].String(),
			PreferredName:  row["preferred_name"].String(),
			TransferDate:   row["transfer_date"].String(),
			FromDepartment: refOptional(deptRefs, row["from_department_id"].String()),
			FromLine:       refOptional(lineRefs, row["from_line_id"].String()),
			FromPlant:      refOptional(plantRefs, row["from_plant_id"].String()),
			ToDepartment:   refOptional(deptRefs, row["to_department_id"].String()),
			ToLine:         refOptional(lineRefs, row["to_line_id"].String()),
			ToPlant:        refOptional(plantRefs, row["to_plant_id"].String()),
			CreatedAt:      row["created_at"].String(),
		})
	}
	return items, nil
}

func (s *employeeRegistryService) TransferList(ctx context.Context, req *v1.TransferListReq) (*v1.TransferListRes, error) {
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

	filters := transferBoardFilters{
		TransferDateFrom:   req.TransferDateFrom,
		TransferDateTo:     req.TransferDateTo,
		FromDepartmentID:   req.FromDepartmentID,
		FromLineID:         req.FromLineID,
		TargetDepartmentID: req.TargetDepartmentID,
		TargetLineID:       req.TargetLineID,
		Search:             req.Search,
	}

	var (
		total int
		rows  gdb.Result
		items []v1.TransferListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyTransferBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count transfers: %w", err)
		}
		total = cnt

		r, err := base.
			Fields(transferListColumns).
			OrderDesc("t.valid_from").
			OrderDesc("t.created_at").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list transfers: %w", err)
		}
		rows = r

		mapped, err := mapTransferListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TransferListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
