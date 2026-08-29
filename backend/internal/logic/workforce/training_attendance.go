package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

var allowedTrainingParticipantAttendanceStatuses = map[string]struct{}{
	"ENROLLED":  {},
	"COMPLETED": {},
	"ABSENT":    {},
}

func (s *trainingService) ParticipantsList(ctx context.Context, req *v1.TrainingParticipantsListReq) (*v1.TrainingParticipantsListRes, error) {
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
		items []v1.TrainingParticipantItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := ensureTrainingSessionVisible(ctx, req.ID); err != nil {
			return err
		}

		base := dbkit.Model(ctx, "tbl_training_participant tp").
			InnerJoin("employees e", "e.id = tp.employee_id").
			Where("tp.session_id", req.ID).
			WhereNot("tp.status", "CANCELLED")

		if req.Search != "" {
			like := "%" + req.Search + "%"
			base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ?)", like, like, like)
		}

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count training participants: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields("tp.employee_id", "tp.status", "e.emp_code", "e.full_name", "e.preferred_name", "e.department_id", "e.line_id", "e.position_id").
			OrderAsc("e.full_name").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list training participants: %w", err)
		}

		mapped, err := mapTrainingParticipantRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TrainingParticipantsListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}

func (s *trainingService) ParticipantsUpdate(ctx context.Context, req *v1.TrainingParticipantsUpdateReq) (*v1.TrainingParticipantsUpdateRes, error) {
	if len(req.Participants) == 0 {
		return nil, apierr.Validation("participants is required")
	}

	updated := 0
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		sessionRow, err := dbkit.Model(ctx, "tbl_training_session").
			Where("id", req.ID).
			Fields("id", "status").
			One()
		if err != nil {
			return fmt.Errorf("load training session: %w", err)
		}
		if sessionRow.IsEmpty() {
			return apierr.NotFound("training session not found")
		}
		if sessionRow["status"].String() != "SCHEDULED" {
			return apierr.Validation("only scheduled sessions can have attendance updated")
		}

		for _, item := range req.Participants {
			if _, ok := allowedTrainingParticipantAttendanceStatuses[item.Status]; !ok {
				return apierr.Validation(fmt.Sprintf("invalid participant status %q", item.Status))
			}

			res, err := dbkit.Model(ctx, "tbl_training_participant").
				Where("session_id", req.ID).
				Where("employee_id", item.EmployeeID).
				WhereNot("status", "CANCELLED").
				Data(g.Map{"status": item.Status}).
				Update()
			if err != nil {
				return fmt.Errorf("update participant attendance: %w", err)
			}
			affected, _ := res.RowsAffected()
			if affected == 0 {
				return apierr.NotFound(fmt.Sprintf("participant %s not found for this session", item.EmployeeID))
			}
			updated += int(affected)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TrainingParticipantsUpdateRes{Updated: updated}, nil
}

func (s *trainingService) SessionComplete(ctx context.Context, req *v1.TrainingSessionCompleteReq) (*v1.TrainingSessionCompleteRes, error) {
	var item v1.TrainingSessionListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_training_session").
			Where("id", req.ID).
			Fields("id", "status").
			One()
		if err != nil {
			return fmt.Errorf("load training session: %w", err)
		}
		if row.IsEmpty() {
			return apierr.NotFound("training session not found")
		}
		if row["status"].String() != "SCHEDULED" {
			return apierr.Validation("only scheduled sessions can be completed")
		}

		unreviewed, err := dbkit.Model(ctx, "tbl_training_participant").
			Where("session_id", req.ID).
			Where("status", "ENROLLED").
			Count()
		if err != nil {
			return fmt.Errorf("count unreviewed participants: %w", err)
		}
		if unreviewed > 0 {
			return apierr.Validation(fmt.Sprintf("%d participant(s) still have unreviewed attendance — mark each as attended or absent before completing", unreviewed))
		}

		_, err = dbkit.Model(ctx, "tbl_training_session").
			Where("id", req.ID).
			Data(g.Map{"status": "COMPLETED"}).
			Update()
		if err != nil {
			return fmt.Errorf("complete training session: %w", err)
		}

		updated, err := dbkit.Model(ctx, "tbl_training_session s").
			LeftJoin("tbl_training_programme p", "p.id = s.programme_id").
			Where("s.id", req.ID).
			Fields("s.id", "s.session_date", "s.location", "s.trainer", "s.description", "s.status", "s.created_at", "p.id as programme_id", "p.name as programme_name").
			One()
		if err != nil {
			return fmt.Errorf("load completed session: %w", err)
		}

		cnt, err := dbkit.Model(ctx, "tbl_training_participant").
			Where("session_id", req.ID).
			WhereNot("status", "CANCELLED").
			Count()
		if err != nil {
			return fmt.Errorf("count participants: %w", err)
		}
		item = mapTrainingSessionRow(updated, cnt)
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TrainingSessionCompleteRes{Data: item}, nil
}

func mapTrainingParticipantRows(ctx context.Context, rows gdb.Result) ([]v1.TrainingParticipantItem, error) {
	deptRefs, err := LookupRefs(ctx, "departments", "name", "code", collectColumn(rows, "department_id"))
	if err != nil {
		return nil, err
	}
	lineRefs, err := LookupRefs(ctx, "production_lines", "name", "code", collectColumn(rows, "line_id"))
	if err != nil {
		return nil, err
	}
	positionRefs, err := LookupRefs(ctx, "tbl_position", "name", "", collectColumn(rows, "position_id"))
	if err != nil {
		return nil, err
	}

	items := make([]v1.TrainingParticipantItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.TrainingParticipantItem{
			EmployeeID:    row["employee_id"].String(),
			EmpCode:       row["emp_code"].String(),
			FullName:      row["full_name"].String(),
			PreferredName: row["preferred_name"].String(),
			Department:    refOptional(deptRefs, row["department_id"].String()),
			Line:          refOptional(lineRefs, row["line_id"].String()),
			Position:      refOptional(positionRefs, row["position_id"].String()),
			Status:        row["status"].String(),
		})
	}
	return items, nil
}
