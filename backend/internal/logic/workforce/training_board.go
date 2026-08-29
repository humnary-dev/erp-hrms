package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

type trainingBoardFilters struct {
	ProgrammeID     string
	SessionDateFrom string
	SessionDateTo   string
	PositionID      string
	Search          string
}

var trainingSessionListColumns = []string{
	"s.id",
	"s.session_date",
	"s.location",
	"s.trainer",
	"s.description",
	"s.status",
	"s.created_at",
	"p.id as programme_id",
	"p.name as programme_name",
}

func applyTrainingBoardFilters(ctx context.Context, f trainingBoardFilters) *gdb.Model {
	base := dbkit.Model(ctx, "tbl_training_session s").
		LeftJoin("tbl_training_programme p", "p.id = s.programme_id")

	if f.ProgrammeID != "" {
		base = base.Where("s.programme_id", f.ProgrammeID)
	}
	if f.SessionDateFrom != "" && f.SessionDateTo != "" {
		base = base.Where("s.session_date >= ? AND s.session_date <= ?", f.SessionDateFrom, f.SessionDateTo)
	} else if f.SessionDateFrom != "" {
		base = base.Where("s.session_date >= ?", f.SessionDateFrom)
	} else if f.SessionDateTo != "" {
		base = base.Where("s.session_date <= ?", f.SessionDateTo)
	}
	if f.PositionID != "" {
		base = base.Where(
			"EXISTS (SELECT 1 FROM tbl_training_participant tp INNER JOIN employees e ON e.id = tp.employee_id WHERE tp.session_id = s.id AND e.position_id = ?)",
			f.PositionID,
		)
	}
	if f.Search != "" {
		like := "%" + f.Search + "%"
		base = base.Where("(p.name ILIKE ? OR s.location ILIKE ? OR s.trainer ILIKE ? OR s.description ILIKE ?)",
			like, like, like, like)
	}
	return base
}

func (s *trainingService) SessionList(ctx context.Context, req *v1.TrainingSessionListReq) (*v1.TrainingSessionListRes, error) {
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

	filters := trainingBoardFilters{
		ProgrammeID:     req.ProgrammeID,
		SessionDateFrom: req.SessionDateFrom,
		SessionDateTo:   req.SessionDateTo,
		PositionID:      req.PositionID,
		Search:          req.Search,
	}

	var (
		total int
		items []v1.TrainingSessionListItem
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := applyTrainingBoardFilters(ctx, filters)

		cnt, err := base.Clone().Count()
		if err != nil {
			return fmt.Errorf("count training sessions: %w", err)
		}
		total = cnt

		rows, err := base.
			Fields(trainingSessionListColumns).
			OrderDesc("s.session_date").
			OrderDesc("s.created_at").
			Page(page, pageSize).
			All()
		if err != nil {
			return fmt.Errorf("list training sessions: %w", err)
		}

		sessionIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			sessionIDs = append(sessionIDs, row["id"].String())
		}

		participantCounts := map[string]int{}
		if len(sessionIDs) > 0 {
			countRows, err := dbkit.Model(ctx, "tbl_training_participant").
				Fields("session_id, COUNT(*) as cnt").
				WhereIn("session_id", sessionIDs).
				Group("session_id").
				All()
			if err != nil {
				return fmt.Errorf("count participants: %w", err)
			}
			for _, cr := range countRows {
				participantCounts[cr["session_id"].String()] = cr["cnt"].Int()
			}
		}

		mapped := make([]v1.TrainingSessionListItem, 0, len(rows))
		for _, row := range rows {
			id := row["id"].String()
			mapped = append(mapped, mapTrainingSessionRow(row, participantCounts[id]))
		}
		items = mapped
		return nil
	})
	if err != nil {
		return nil, err
	}

	return &v1.TrainingSessionListRes{
		Data: items,
		Page: v1.NewPageMeta(page, pageSize, total),
	}, nil
}
