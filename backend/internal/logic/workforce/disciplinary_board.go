package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type disciplinaryBoardFilters struct {
	IncidentDateFrom string
	IncidentDateTo   string
	DepartmentID     string
	LineID           string
	PositionID       string
	RecordType       string
	Severity         string
	Status           string
	Search           string
	EmployeeIDs      []string
}

var disciplinaryBoardListColumns = []string{
	"d.id",
	"d.employee_id",
	"d.record_type",
	"d.severity",
	"d.reference_no",
	"d.incident_date",
	"d.violation_summary",
	"d.status",
	"d.issued_at",
	"e.emp_code",
	"e.full_name",
	"e.preferred_name",
	"e.department_id",
	"e.line_id",
	"e.position_id",
}

func applyDisciplinaryBoardFilters(ctx context.Context, f disciplinaryBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "employee_disciplinary_records d").
		InnerJoin("employees e", "e.id = d.employee_id").
		Where("e.is_archived", false)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "d.employee_id")

	if f.DepartmentID != "" {
		base = base.Where("e.department_id", f.DepartmentID)
	}
	if f.LineID != "" {
		base = base.Where("e.line_id", f.LineID)
	}
	if f.PositionID != "" {
		base = base.Where("e.position_id", f.PositionID)
	}
	if f.RecordType != "" {
		base = base.Where("d.record_type", f.RecordType)
	}
	if f.Severity != "" {
		base = base.Where("d.severity", f.Severity)
	}
	if f.Status != "" {
		base = base.Where("d.status", f.Status)
	}
	if f.IncidentDateFrom != "" && f.IncidentDateTo != "" {
		base = base.Where("d.incident_date >= ? AND d.incident_date <= ?", f.IncidentDateFrom, f.IncidentDateTo)
	} else if f.IncidentDateFrom != "" {
		base = base.Where("d.incident_date >= ?", f.IncidentDateFrom)
	} else if f.IncidentDateTo != "" {
		base = base.Where("d.incident_date <= ?", f.IncidentDateTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("d.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ? OR d.reference_no ILIKE ? OR d.violation_summary ILIKE ?)",
			like, like, like, like, like)
	}
	return base
}

func mapDisciplinaryBoardListRows(ctx context.Context, rows gdb.Result) ([]v1.DisciplinaryBoardListItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	lineRefs, err := LookupRefs(ctx, "production_lines", "name", "code", collectColumn(rows, "line_id"))
	if err != nil {
		return nil, err
	}
	positionRefs, err := LookupRefs(ctx, "positions", "name", "code", collectColumn(rows, "position_id"))
	if err != nil {
		return nil, err
	}

	items := make([]v1.DisciplinaryBoardListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.DisciplinaryBoardListItem{
			ID:               row["id"].String(),
			EmployeeID:       row["employee_id"].String(),
			EmpCode:          row["emp_code"].String(),
			FullName:         row["full_name"].String(),
			PreferredName:    row["preferred_name"].String(),
			Department:       refOptional(deptRefs, row["department_id"].String()),
			Line:             refOptional(lineRefs, row["line_id"].String()),
			Position:         refOptional(positionRefs, row["position_id"].String()),
			RecordType:       row["record_type"].String(),
			Severity:         row["severity"].String(),
			ReferenceNo:      row["reference_no"].String(),
			IncidentDate:     row["incident_date"].String(),
			ViolationSummary: row["violation_summary"].String(),
			Status:           row["status"].String(),
			IssuedAt:         row["issued_at"].String(),
		})
	}
	return items, nil
}

func (s *disciplinaryService) BoardList(ctx context.Context, req *v1.DisciplinaryBoardListReq) (*v1.DisciplinaryBoardListRes, error) {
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

	filters := disciplinaryBoardFilters{
		IncidentDateFrom: req.IncidentDateFrom,
		IncidentDateTo:   req.IncidentDateTo,
		DepartmentID:     req.DepartmentID,
		LineID:           req.LineID,
		PositionID:       req.PositionID,
		RecordType:       req.RecordType,
		Severity:         req.Severity,
		Status:           req.Status,
		Search:           req.Search,
	}

	var (
		total int
		items []v1.DisciplinaryBoardListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyDisciplinaryBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count disciplinary board: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(disciplinaryBoardListColumns).
			OrderDesc("d.incident_date").
			OrderDesc("d.issued_at").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list disciplinary board: %w", err)
		}

		mapped, err := mapDisciplinaryBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.DisciplinaryBoardListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
