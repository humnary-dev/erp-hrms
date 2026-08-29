package workforce

import (
	"bytes"
	"context"
	"fmt"
	"html"
	"strings"
	"time"

	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

type trainingSessionPrintData struct {
	SessionDate   string
	ProgrammeName string
	Location      string
	Trainer       string
	Description   string
	Trainees      []trainingTraineeRow
}

type trainingTraineeRow struct {
	LineName       string
	EmpCode        string
	FullName       string
	DepartmentName string
	PositionName   string
}

// SessionPrintPdf renders one printable page per selected training session: schedule header
// fields plus a trainee table sorted by production line (display_order_no, then name) and
// employee code within each line. Uses the same built-in HTML → LibreOffice PDF path as
// ContractEvaluationPrintPdf's multi-record fallback — mailmerge has no repeating-row region.
func (s *trainingService) SessionPrintPdf(ctx context.Context, req *v1.TrainingSessionPrintPdfReq) (*v1.TrainingSessionPrintPdfRes, error) {
	if len(req.SessionIDs) == 0 {
		return nil, apierr.Validation("session_ids is required")
	}

	var (
		companyName string
		sessions    []trainingSessionPrintData
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		companyNameVal, err := dbkit.Model(ctx, "tenants").Where("id", reqctx.TenantID(ctx)).Value("company_name")
		if err != nil {
			return fmt.Errorf("load company name: %w", err)
		}
		companyName = companyNameVal.String()
		if companyName == "" {
			companyName = "Garment Manufacturing Co., Ltd."
		}

		rows, err := dbkit.Model(ctx, "tbl_training_session s").
			LeftJoin("tbl_training_programme p", "p.id = s.programme_id").
			WhereIn("s.id", req.SessionIDs).
			Fields("s.id", "s.session_date", "s.location", "s.trainer", "s.description", "p.name as programme_name").
			OrderAsc("s.session_date").
			OrderAsc("s.created_at").
			All()
		if err != nil {
			return fmt.Errorf("load training sessions: %w", err)
		}
		if len(rows) == 0 {
			return apierr.NotFound("no training sessions found")
		}
		if len(rows) != len(req.SessionIDs) {
			return apierr.NotFound("one or more training sessions not found")
		}

		for _, row := range rows {
			sessionID := row["id"].String()
			trainees, err := loadTrainingTraineeRows(ctx, sessionID)
			if err != nil {
				return err
			}
			sessions = append(sessions, trainingSessionPrintData{
				SessionDate:   formatTrainingPrintDate(row["session_date"].String()),
				ProgrammeName: row["programme_name"].String(),
				Location:      row["location"].String(),
				Trainer:       row["trainer"].String(),
				Description:   row["description"].String(),
				Trainees:      trainees,
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	htmlContent := buildTrainingSchedulePrintHTML(companyName, sessions)
	pdfBytes, err := pdfconvert.ToPDF(ctx, "training-schedule.html", []byte(htmlContent))
	if err != nil {
		return nil, apierr.Internal("training schedule pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/training/print-schedule-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("upload training schedule pdf: %w", err)
	}

	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("presign training schedule pdf: %w", err)
	}

	return &v1.TrainingSessionPrintPdfRes{
		URL:              url,
		ExpiresInSeconds: 30,
	}, nil
}

func loadTrainingTraineeRows(ctx context.Context, sessionID string) ([]trainingTraineeRow, error) {
	rows, err := dbkit.Model(ctx, "tbl_training_participant tp").
		InnerJoin("employees e", "e.id = tp.employee_id").
		LeftJoin("production_lines pl", "pl.id = e.line_id").
		LeftJoin("departments d", "d.id = e.department_id").
		LeftJoin("tbl_position pos", "pos.id = e.position_id").
		Where("tp.session_id", sessionID).
		WhereNot("tp.status", "CANCELLED").
		Fields(
			"e.emp_code",
			"e.full_name",
			"pl.name as line_name",
			"pl.display_order_no",
			"d.name as department_name",
			"pos.name as position_name",
		).
		Order("COALESCE(pl.display_order_no, 2147483647) ASC, COALESCE(pl.name, '') ASC, e.emp_code ASC").
		All()
	if err != nil {
		return nil, fmt.Errorf("load trainees for session %s: %w", sessionID, err)
	}

	trainees := make([]trainingTraineeRow, 0, len(rows))
	for _, row := range rows {
		trainees = append(trainees, trainingTraineeRow{
			LineName:       row["line_name"].String(),
			EmpCode:        row["emp_code"].String(),
			FullName:       row["full_name"].String(),
			DepartmentName: row["department_name"].String(),
			PositionName:   row["position_name"].String(),
		})
	}
	return trainees, nil
}

func formatTrainingPrintDate(isoDate string) string {
	if isoDate == "" {
		return "—"
	}
	t, err := time.Parse("2006-01-02", isoDate)
	if err != nil {
		return isoDate
	}
	return t.Format("02 January 2006")
}

func buildTrainingSchedulePrintHTML(companyName string, sessions []trainingSessionPrintData) string {
	var buf bytes.Buffer
	buf.WriteString(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body {
    font-family: "Liberation Sans", "DejaVu Sans", sans-serif;
    margin: 0;
    padding: 0;
    background-color: #ffffff;
    color: #1e293b;
  }
  .session-page {
    box-sizing: border-box;
    width: 100%;
    max-width: 800px;
    margin: 0 auto;
    padding: 24px;
  }
  .header {
    text-align: center;
    margin-bottom: 20px;
  }
  .header h2 {
    margin: 0 0 4px 0;
    font-size: 16px;
    text-transform: uppercase;
    font-weight: bold;
  }
  .header h3 {
    margin: 0;
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
  }
  .info-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 18px;
    font-size: 11px;
  }
  .info-table td {
    padding: 6px 8px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
  }
  .info-table td.label {
    width: 28%;
    font-weight: bold;
    background-color: #f8fafc;
    color: #475569;
  }
  .section-title {
    font-size: 12px;
    font-weight: bold;
    margin: 0 0 8px 0;
    color: #1e293b;
  }
  .trainee-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10px;
    margin-bottom: 12px;
  }
  .trainee-table th {
    background-color: #f1f5f9;
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    font-weight: bold;
    text-align: left;
    color: #475569;
  }
  .trainee-table td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    color: #334155;
  }
  .trainee-table td.center {
    text-align: center;
  }
  .empty-note {
    font-size: 10px;
    color: #64748b;
    font-style: italic;
    margin-bottom: 12px;
  }
</style>
</head>
<body>`)

	for i, session := range sessions {
		if i > 0 {
			buf.WriteString(`<p style="page-break-before: always; clear: both;"></p>`)
		}

		buf.WriteString(`<div class="session-page">`)
		buf.WriteString(fmt.Sprintf(`
  <div class="header">
    <h2>%s</h2>
    <h3>Training Schedule &amp; Trainee List (កាលវិភាគបណ្តុះបណ្តាល និងបញ្ជីអ្នកចូលរួម)</h3>
  </div>

  <table class="info-table">
    <tr>
      <td class="label">Session Date / កាលបរិច្ឆេទ</td>
      <td>%s</td>
    </tr>
    <tr>
      <td class="label">Programme / កម្មវិធី</td>
      <td>%s</td>
    </tr>
    <tr>
      <td class="label">Location / ទីតាំង</td>
      <td>%s</td>
    </tr>
    <tr>
      <td class="label">Trainer / គ្រូបង្រៀន</td>
      <td>%s</td>
    </tr>
    <tr>
      <td class="label">Description / ពិពណ៌នា</td>
      <td>%s</td>
    </tr>
  </table>

  <p class="section-title">Trainee List (sorted by production line, then employee code)</p>`,
			html.EscapeString(companyName),
			html.EscapeString(session.SessionDate),
			html.EscapeString(orDash(session.ProgrammeName)),
			html.EscapeString(orDash(session.Location)),
			html.EscapeString(orDash(session.Trainer)),
			html.EscapeString(orDash(session.Description)),
		))

		if len(session.Trainees) == 0 {
			buf.WriteString(`<p class="empty-note">No enrolled trainees for this session.</p>`)
		} else {
			buf.WriteString(`
  <table class="trainee-table">
    <thead>
      <tr>
        <th style="width: 5%; text-align: center;">No.</th>
        <th style="width: 18%;">Production Line</th>
        <th style="width: 12%;">Emp Code</th>
        <th style="width: 25%;">Name</th>
        <th style="width: 20%;">Department</th>
        <th style="width: 20%;">Position</th>
      </tr>
    </thead>
    <tbody>`)

			for idx, trainee := range session.Trainees {
				buf.WriteString(fmt.Sprintf(`
      <tr>
        <td class="center">%d</td>
        <td>%s</td>
        <td>%s</td>
        <td>%s</td>
        <td>%s</td>
        <td>%s</td>
      </tr>`,
					idx+1,
					html.EscapeString(orDash(trainee.LineName)),
					html.EscapeString(trainee.EmpCode),
					html.EscapeString(trainee.FullName),
					html.EscapeString(orDash(trainee.DepartmentName)),
					html.EscapeString(orDash(trainee.PositionName)),
				))
			}

			buf.WriteString(`
    </tbody>
  </table>`)
		}

		buf.WriteString(`</div>`)
	}

	buf.WriteString(`
</body>
</html>`)
	return buf.String()
}

func orDash(value string) string {
	if strings.TrimSpace(value) == "" {
		return "—"
	}
	return value
}
