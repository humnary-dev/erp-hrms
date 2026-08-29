package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type trainingService struct{}

func init() {
	service.RegisterTraining(&trainingService{})
}

func (s *trainingService) ProgrammeList(ctx context.Context, req *v1.TrainingProgrammeListReq) (*v1.TrainingProgrammeListRes, error) {
	var items []v1.TrainingProgrammeItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.Model(ctx, "tbl_training_programme")
		if !req.IncludeInactive {
			m = m.Where("is_active", true)
		}
		rows, err := m.OrderAsc("name").All()
		if err != nil {
			return fmt.Errorf("list training programmes: %w", err)
		}
		for _, row := range rows {
			items = append(items, v1.TrainingProgrammeItem{
				ID:       row["id"].String(),
				Name:     row["name"].String(),
				Category: row["category"].String(),
				IsActive: row["is_active"].Bool(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingProgrammeListRes{Data: items}, nil
}

func (s *trainingService) ProgrammeCreate(ctx context.Context, req *v1.TrainingProgrammeCreateReq) (*v1.TrainingProgrammeCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	id := uuid.NewString()
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_training_programme").Data(g.Map{
			"id":        id,
			"tenant_id": tenantID,
			"name":      req.Name,
			"category":  req.Category,
			"is_active": true,
		}).Insert()
		if err != nil {
			return fmt.Errorf("create training programme: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingProgrammeCreateRes{ID: id}, nil
}

func (s *trainingService) ProgrammeUpdate(ctx context.Context, req *v1.TrainingProgrammeUpdateReq) (*v1.TrainingProgrammeUpdateRes, error) {
	if req.Name == nil && req.Category == nil && req.IsActive == nil {
		return nil, apierr.Validation("at least one field is required")
	}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		data := g.Map{}
		if req.Name != nil {
			data["name"] = *req.Name
		}
		if req.Category != nil {
			data["category"] = *req.Category
		}
		if req.IsActive != nil {
			data["is_active"] = *req.IsActive
		}

		res, err := dbkit.Model(ctx, "tbl_training_programme").Where("id", req.ID).Data(data).Update()
		if err != nil {
			return fmt.Errorf("update training programme: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("training programme not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingProgrammeUpdateRes{}, nil
}

func (s *trainingService) ProgrammeDelete(ctx context.Context, req *v1.TrainingProgrammeDeleteReq) (*v1.TrainingProgrammeDeleteRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		res, err := dbkit.Model(ctx, "tbl_training_programme").
			Where("id", req.ID).
			Data(g.Map{"is_active": false}).
			Update()
		if err != nil {
			return fmt.Errorf("deactivate training programme: %w", err)
		}
		affected, _ := res.RowsAffected()
		if affected == 0 {
			return apierr.NotFound("training programme not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingProgrammeDeleteRes{}, nil
}

func (s *trainingService) SessionCreate(ctx context.Context, req *v1.TrainingSessionCreateReq) (*v1.TrainingSessionCreateRes, error) {
	tenantID := reqctx.TenantID(ctx)
	userID := reqctx.UserID(ctx)
	sessionID := uuid.NewString()

	var item v1.TrainingSessionListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		cnt, err := dbkit.Model(ctx, "tbl_training_programme").
			Where("id", req.ProgrammeID).
			Where("is_active", true).
			Count()
		if err != nil {
			return fmt.Errorf("verify programme: %w", err)
		}
		if cnt == 0 {
			return apierr.NotFound("training programme not found")
		}

		_, err = dbkit.Model(ctx, "tbl_training_session").Data(g.Map{
			"id":           sessionID,
			"tenant_id":    tenantID,
			"programme_id": req.ProgrammeID,
			"session_date": req.SessionDate,
			"location":     req.Location,
			"trainer":      req.Trainer,
			"description":  req.Description,
			"status":       "SCHEDULED",
			"created_by":   userID,
		}).Insert()
		if err != nil {
			return fmt.Errorf("create training session: %w", err)
		}

		row, err := dbkit.Model(ctx, "tbl_training_session s").
			LeftJoin("tbl_training_programme p", "p.id = s.programme_id").
			Where("s.id", sessionID).
			Fields("s.id", "s.session_date", "s.location", "s.trainer", "s.description", "s.status", "s.created_at", "p.id as programme_id", "p.name as programme_name").
			One()
		if err != nil {
			return fmt.Errorf("load created session: %w", err)
		}
		item = mapTrainingSessionRow(row, 0)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingSessionCreateRes{Data: item}, nil
}

func (s *trainingService) SessionUpdate(ctx context.Context, req *v1.TrainingSessionUpdateReq) (*v1.TrainingSessionUpdateRes, error) {
	if req.SessionDate == nil && req.Location == nil && req.Trainer == nil && req.Description == nil {
		return nil, apierr.Validation("at least one field is required")
	}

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
			return apierr.Validation("only scheduled sessions can be updated")
		}

		data := g.Map{}
		if req.SessionDate != nil {
			data["session_date"] = *req.SessionDate
		}
		if req.Location != nil {
			data["location"] = *req.Location
		}
		if req.Trainer != nil {
			data["trainer"] = *req.Trainer
		}
		if req.Description != nil {
			data["description"] = *req.Description
		}

		_, err = dbkit.Model(ctx, "tbl_training_session").Where("id", req.ID).Data(data).Update()
		if err != nil {
			return fmt.Errorf("update training session: %w", err)
		}

		updated, err := dbkit.Model(ctx, "tbl_training_session s").
			LeftJoin("tbl_training_programme p", "p.id = s.programme_id").
			Where("s.id", req.ID).
			Fields("s.id", "s.session_date", "s.location", "s.trainer", "s.description", "s.status", "s.created_at", "p.id as programme_id", "p.name as programme_name").
			One()
		if err != nil {
			return fmt.Errorf("load updated session: %w", err)
		}

		cnt, err := dbkit.Model(ctx, "tbl_training_participant").Where("session_id", req.ID).Count()
		if err != nil {
			return fmt.Errorf("count participants: %w", err)
		}
		item = mapTrainingSessionRow(updated, cnt)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingSessionUpdateRes{Data: item}, nil
}

func (s *trainingService) SessionDelete(ctx context.Context, req *v1.TrainingSessionDeleteReq) (*v1.TrainingSessionDeleteRes, error) {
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
		if row["status"].String() == "CANCELLED" {
			return apierr.Validation("training session is already cancelled")
		}

		_, err = dbkit.Model(ctx, "tbl_training_session").
			Where("id", req.ID).
			Data(g.Map{"status": "CANCELLED"}).
			Update()
		if err != nil {
			return fmt.Errorf("cancel training session: %w", err)
		}

		_, err = dbkit.Model(ctx, "tbl_training_participant").
			Where("session_id", req.ID).
			Where("status", "ENROLLED").
			Data(g.Map{"status": "CANCELLED"}).
			Update()
		if err != nil {
			return fmt.Errorf("cancel enrolled participants: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TrainingSessionDeleteRes{}, nil
}

func (s *trainingService) EligibleEmployees(ctx context.Context, req *v1.TrainingEligibleEmployeesReq) (*v1.TrainingEligibleEmployeesRes, error) {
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
		items []v1.TrainingEligibleEmployeeItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := ensureTrainingSessionVisible(ctx, req.ID); err != nil {
			return err
		}

		base := dbkit.Model(ctx, "employees e").
			Where("e.is_archived", false).
			Where("e.employee_status", "ACTIVE").
			Where("NOT EXISTS (SELECT 1 FROM tbl_training_participant tp WHERE tp.session_id = ? AND tp.employee_id = e.id)", req.ID)

		base = dbkit.ScopeEmployeeOwned(ctx, base, "e.id")

		if req.DepartmentID != "" {
			base = base.Where("e.department_id", req.DepartmentID)
		}
		if req.LineID != "" {
			base = base.Where("e.line_id", req.LineID)
		}
		if req.PositionID != "" {
			base = base.Where("e.position_id", req.PositionID)
		}
		if req.Search != "" {
			like := "%" + req.Search + "%"
			base = base.Where("(e.full_name ILIKE ? OR e.emp_code ILIKE ? OR e.badge_no ILIKE ?)", like, like, like)
		}

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count eligible employees: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields("e.id", "e.emp_code", "e.full_name", "e.preferred_name", "e.department_id", "e.line_id", "e.position_id").
			OrderAsc("e.full_name").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list eligible employees: %w", err)
		}

		mapped, err := mapTrainingEligibleRows(ctx, rows)
		if err != nil {
			return err
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TrainingEligibleEmployeesRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}

func (s *trainingService) ParticipantsAdd(ctx context.Context, req *v1.TrainingParticipantsAddReq) (*v1.TrainingParticipantsAddRes, error) {
	if len(req.EmployeeIDs) == 0 {
		return nil, apierr.Validation("employee_ids is required")
	}

	tenantID := reqctx.TenantID(ctx)
	added := 0

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := ensureTrainingSessionVisible(ctx, req.ID); err != nil {
			return err
		}

		for _, empID := range req.EmployeeIDs {
			if err := EnsureEmployeeVisible(ctx, empID); err != nil {
				return apierr.NotFound(fmt.Sprintf("employee %s not found", empID))
			}

			cnt, err := dbkit.Model(ctx, "tbl_training_participant").
				Where("session_id", req.ID).
				Where("employee_id", empID).
				Count()
			if err != nil {
				return fmt.Errorf("check participant: %w", err)
			}
			if cnt > 0 {
				continue
			}

			_, err = dbkit.Model(ctx, "tbl_training_participant").Data(g.Map{
				"id":          uuid.NewString(),
				"tenant_id":   tenantID,
				"session_id":  req.ID,
				"employee_id": empID,
				"status":      "ENROLLED",
			}).Insert()
			if err != nil {
				return fmt.Errorf("add participant: %w", err)
			}
			added++
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TrainingParticipantsAddRes{Added: added}, nil
}

func ensureTrainingSessionVisible(ctx context.Context, sessionID string) error {
	cnt, err := dbkit.Model(ctx, "tbl_training_session").Where("id", sessionID).Count()
	if err != nil {
		return fmt.Errorf("verify session: %w", err)
	}
	if cnt == 0 {
		return apierr.NotFound("training session not found")
	}
	return nil
}

func mapTrainingSessionRow(row gdb.Record, participantCount int) v1.TrainingSessionListItem {
	item := v1.TrainingSessionListItem{
		ID:               row["id"].String(),
		SessionDate:      row["session_date"].String(),
		Location:         row["location"].String(),
		Trainer:          row["trainer"].String(),
		Description:      row["description"].String(),
		Status:           row["status"].String(),
		ParticipantCount: participantCount,
		CreatedAt:        row["created_at"].String(),
	}
	if progID := row["programme_id"].String(); progID != "" {
		item.Programme = &v1.RefBrief{
			ID:   progID,
			Name: row["programme_name"].String(),
		}
	}
	return item
}

func mapTrainingEligibleRows(ctx context.Context, rows gdb.Result) ([]v1.TrainingEligibleEmployeeItem, error) {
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

	items := make([]v1.TrainingEligibleEmployeeItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.TrainingEligibleEmployeeItem{
			ID:            row["id"].String(),
			EmpCode:       row["emp_code"].String(),
			FullName:      row["full_name"].String(),
			PreferredName: row["preferred_name"].String(),
			Department:    refOptional(deptRefs, row["department_id"].String()),
			Line:          refOptional(lineRefs, row["line_id"].String()),
			Position:      refOptional(positionRefs, row["position_id"].String()),
		})
	}
	return items, nil
}
