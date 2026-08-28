package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type employeeDocumentBoardFilters struct {
	DocType        string
	ExpiryDateFrom string
	ExpiryDateTo   string
	Search         string
	EmployeeIDs    []string
}

var employeeDocumentBoardListColumns = []string{
	"ed.id",
	"ed.employee_id",
	"ed.doc_type",
	"ed.doc_label",
	"ed.doc_no",
	"ed.issued_date",
	"ed.expiry_date",
	"ed.is_verified",
	"ed.uploaded_at",
	"e.emp_code",
	"e.full_name",
	"e.preferred_name",
	"e.department_id",
	"e.line_id",
}

func applyEmployeeDocumentBoardFilters(ctx context.Context, f employeeDocumentBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "employee_documents ed").
		InnerJoin("employees e", "e.id = ed.employee_id").
		Where("ed.is_current", true).
		Where("e.is_archived", false).
		Where("ed.expiry_date IS NOT NULL")
	base = dbkit.ScopeEmployeeOwned(ctx, base, "ed.employee_id")

	if f.DocType != "" {
		base = base.Where("ed.doc_type", f.DocType)
	}
	if f.ExpiryDateFrom != "" && f.ExpiryDateTo != "" {
		base = base.Where("ed.expiry_date >= ? AND ed.expiry_date <= ?", f.ExpiryDateFrom, f.ExpiryDateTo)
	} else if f.ExpiryDateFrom != "" {
		base = base.Where("ed.expiry_date >= ?", f.ExpiryDateFrom)
	} else if f.ExpiryDateTo != "" {
		base = base.Where("ed.expiry_date <= ?", f.ExpiryDateTo)
	}
	if len(f.EmployeeIDs) > 0 {
		base = base.WhereIn("ed.employee_id", f.EmployeeIDs)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ? OR ed.doc_label ILIKE ? OR ed.doc_no ILIKE ?)",
			like, like, like, like, like)
	}
	return base
}

func mapEmployeeDocumentBoardListRows(ctx context.Context, rows gdb.Result) ([]v1.EmployeeDocumentBoardListItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	lineRefs, err := LookupRefs(ctx, "production_lines", "name", "code", collectColumn(rows, "line_id"))
	if err != nil {
		return nil, err
	}

	items := make([]v1.EmployeeDocumentBoardListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.EmployeeDocumentBoardListItem{
			ID:            row["id"].String(),
			EmployeeID:      row["employee_id"].String(),
			EmpCode:         row["emp_code"].String(),
			FullName:        row["full_name"].String(),
			PreferredName:   row["preferred_name"].String(),
			Department:      refOptional(deptRefs, row["department_id"].String()),
			Line:            refOptional(lineRefs, row["line_id"].String()),
			DocType:         row["doc_type"].String(),
			DocLabel:        row["doc_label"].String(),
			DocNo:           row["doc_no"].String(),
			IssuedDate:      row["issued_date"].String(),
			ExpiryDate:      row["expiry_date"].String(),
			IsVerified:      row["is_verified"].Bool(),
			UploadedAt:      row["uploaded_at"].String(),
		})
	}
	return items, nil
}

func (s *documentsService) BoardList(ctx context.Context, req *v1.EmployeeDocumentBoardListReq) (*v1.EmployeeDocumentBoardListRes, error) {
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

	filters := employeeDocumentBoardFilters{
		DocType:        req.DocType,
		ExpiryDateFrom: req.ExpiryDateFrom,
		ExpiryDateTo:   req.ExpiryDateTo,
		Search:         req.Search,
	}

	var (
		total int
		items []v1.EmployeeDocumentBoardListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyEmployeeDocumentBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count employee document board: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(employeeDocumentBoardListColumns).
			OrderAsc("ed.expiry_date").
			OrderDesc("ed.uploaded_at").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list employee document board: %w", err)
		}

		mapped, err := mapEmployeeDocumentBoardListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.EmployeeDocumentBoardListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
