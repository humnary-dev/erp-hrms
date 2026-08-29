package workforce

import (
	"bytes"
	"context"
	"fmt"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

type trainingReportFilters struct {
	SessionIDs []string
}

func applyTrainingReportFilters(ctx context.Context, f trainingReportFilters) *gdb.Model {
	base := dbkit.Model(ctx, "tbl_training_participant tp").
		InnerJoin("tbl_training_session s", "s.id = tp.session_id").
		InnerJoin("employees e", "e.id = tp.employee_id").
		LeftJoin("tbl_training_programme p", "p.id = s.programme_id").
		Where("s.status", "COMPLETED").
		WhereNot("tp.status", "CANCELLED").
		WhereIn("s.id", f.SessionIDs)
	base = dbkit.ScopeEmployeeOwned(ctx, base, "e.id")
	return base
}

func (s *trainingService) Report(ctx context.Context, req *v1.TrainingReportReq) (*v1.TrainingReportRes, error) {
	if len(req.SessionIDs) == 0 {
		return nil, apierr.Validation("session_ids is required")
	}

	filters := trainingReportFilters{
		SessionIDs: req.SessionIDs,
	}

	var htmlBody string
	rowCount := 0
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		sessionCount, err := dbkit.Model(ctx, "tbl_training_session").
			WhereIn("id", req.SessionIDs).
			Count()
		if err != nil {
			return fmt.Errorf("verify training sessions: %w", err)
		}
		if sessionCount == 0 {
			return apierr.NotFound("no training sessions found")
		}
		if sessionCount != len(req.SessionIDs) {
			return apierr.NotFound("one or more training sessions not found")
		}

		rows, err := applyTrainingReportFilters(ctx, filters).
			LeftJoin("production_lines pl", "pl.id = e.line_id").
			LeftJoin("departments d", "d.id = e.department_id").
			LeftJoin("tbl_position pos", "pos.id = e.position_id").
			Fields(
				"s.session_date",
				"p.name as programme_name",
				"s.location",
				"s.trainer",
				"e.emp_code",
				"e.full_name",
				"d.name as department_name",
				"pl.name as line_name",
				"pos.name as position_name",
				"tp.status as attendance_status",
			).
			OrderAsc("s.session_date").
			Order("COALESCE(pl.display_order_no, 2147483647) ASC, COALESCE(pl.name, '') ASC").
			OrderAsc("e.emp_code").
			All()
		if err != nil {
			return fmt.Errorf("report completed training: %w", err)
		}

		reportRows := make([]trainingReportRow, 0, len(rows))
		for _, row := range rows {
			reportRows = append(reportRows, trainingReportRow{
				SessionDate:      formatTrainingPrintDate(row["session_date"].String()),
				ProgrammeName:    row["programme_name"].String(),
				Location:         row["location"].String(),
				Trainer:          row["trainer"].String(),
				EmpCode:          row["emp_code"].String(),
				FullName:         row["full_name"].String(),
				Department:       row["department_name"].String(),
				Line:             row["line_name"].String(),
				Position:         row["position_name"].String(),
				AttendanceStatus: row["attendance_status"].String(),
			})
		}
		rowCount = len(reportRows)

		reportData := buildTrainingReportData(ctx, reportRows)
		rendered, err := renderBoardReportHTML(ctx, TemplateTypeTrainingReport, reportData, func() string {
			return fallbackTrainingReportHTML(reportData)
		})
		if err != nil {
			return err
		}
		htmlBody = rendered
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "completed-training-report.html", []byte(htmlBody))
	if err != nil {
		return nil, apierr.Internal("completed training report pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/reports/completed-training-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("report completed training: upload: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("report completed training: presign: %w", err)
	}

	return &v1.TrainingReportRes{
		URL:              url,
		ExpiresInSeconds: 30,
		RowCount:         rowCount,
	}, nil
}
