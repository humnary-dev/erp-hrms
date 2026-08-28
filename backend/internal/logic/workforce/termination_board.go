package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

func (s *employeeRegistryService) TerminationList(ctx context.Context, req *v1.TerminationListReq) (*v1.TerminationListRes, error) {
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

	var (
		total int
		items []v1.TerminationListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		filters := terminationBoardFilters{
			TerminationType:     req.TerminationType,
			TerminationDateFrom: req.TerminationDateFrom,
			TerminationDateTo:   req.TerminationDateTo,
			WithoutNotice:       req.WithoutNotice,
			Search:              req.Search,
		}
		base := applyTerminationBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count terminations: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(
				"t.id",
				"t.employee_id",
				"t.termination_date",
				"t.notice_date",
				"t.termination_type",
				"t.termination_reason",
				"t.previous_status",
				"t.created_at",
				"e.emp_code",
				"e.full_name",
				"e.preferred_name",
				"e.department_id",
				"e.plant_id",
			).
			OrderDesc("t.termination_date").
			OrderDesc("t.created_at").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list terminations: %w", err)
		}

		mapped, err := mapTerminationListRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TerminationListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}

func collectColumn(rows gdb.Result, column string) []string {
	out := make([]string, 0, len(rows))
	for _, row := range rows {
		out = append(out, row[column].String())
	}
	return out
}
