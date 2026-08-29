package workforce

import (
	"bytes"
	"context"
	"fmt"
	"html"
	"html/template"
	"io"
	"strings"
	"time"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

const (
	TemplateTypePositionCompensationReport = "POSITION_COMPENSATION_REPORT"
	TemplateTypeTransferReport             = "TRANSFER_REPORT"
	TemplateTypeTerminationReport          = "TERMINATION_REPORT"
	TemplateTypeDisciplinaryBoardReport    = "DISCIPLINARY_BOARD_REPORT"
	TemplateTypeEmployeeUnionReport        = "EMPLOYEE_UNION_REPORT"
	TemplateTypeEmployeeDocumentReport     = "EMPLOYEE_DOCUMENT_REPORT"
	TemplateTypeEmployeeContractReport     = "EMPLOYEE_CONTRACT_REPORT"
	TemplateTypeTrainingReport             = "TRAINING_REPORT"
)

type boardReportMeta struct {
	CompanyName string
	GeneratedAt string
	RowCount    int
}

type positionCompReportData struct {
	boardReportMeta
	Rows []positionCompReportRow
}

type positionCompReportRow struct {
	EmpCode          string
	FullName         string
	Department       string
	Position         string
	Grade            string
	Skill            string
	ValidFrom        string
	BasicWageMonthly float64
	PositionBonus    float64
	SkillBonus       float64
	EmployeeStatus   string
}

type transferReportData struct {
	boardReportMeta
	Rows []transferReportRow
}

type transferReportRow struct {
	EmpCode        string
	FullName       string
	FromDepartment string
	FromLine       string
	ToDepartment   string
	ToLine         string
	TransferDate   string
}

type terminationReportData struct {
	boardReportMeta
	Rows []terminationReportRow
}

type terminationReportRow struct {
	EmpCode           string
	FullName          string
	Department        string
	Plant             string
	TerminationType   string
	TerminationDate   string
	NoticeDate        string
	PreviousStatus    string
	TerminationReason string
}

type disciplinaryBoardReportData struct {
	boardReportMeta
	Rows []disciplinaryBoardReportRow
}

type disciplinaryBoardReportRow struct {
	EmpCode          string
	FullName         string
	Department       string
	Line             string
	Position         string
	ReferenceNo      string
	RecordType       string
	Severity         string
	IncidentDate     string
	ViolationSummary string
	Status           string
}

type employeeDocumentBoardReportData struct {
	boardReportMeta
	Rows []employeeDocumentBoardReportRow
}

type employeeDocumentBoardReportRow struct {
	EmpCode    string
	FullName   string
	Department string
	Line       string
	DocType    string
	DocLabel   string
	DocNo      string
	IssuedDate string
	ExpiryDate string
	IsVerified string
	UploadedAt string
}

type employeeContractBoardReportData struct {
	boardReportMeta
	Rows []employeeContractBoardReportRow
}

type employeeContractBoardReportRow struct {
	EmpCode      string
	FullName     string
	Department   string
	Line         string
	Plant        string
	Position     string
	ContractType string
	ContractFrom string
	ContractTo   string
	Duration     int
	Status       string
	BasicSalary  float64
}

type employeeUnionReportData struct {
	boardReportMeta
	Rows []employeeUnionReportRow
}

type employeeUnionReportRow struct {
	EmpCode       string
	FullName      string
	Department    string
	Plant         string
	Union         string
	LocalNo       string
	DateOfJoined  string
	IsActive      string
	ContributeFee float64
}

type trainingReportData struct {
	boardReportMeta
	Rows []trainingReportRow
}

type trainingReportRow struct {
	SessionDate      string
	ProgrammeName    string
	Location         string
	Trainer          string
	EmpCode          string
	FullName         string
	Department       string
	Line             string
	Position         string
	AttendanceStatus string
}

func newBoardReportMeta(ctx context.Context, rowCount int) boardReportMeta {
	return boardReportMeta{
		CompanyName: loadCompanyName(ctx),
		GeneratedAt: time.Now().Format("2006-01-02 15:04"),
		RowCount:    rowCount,
	}
}

func buildPositionCompReportData(ctx context.Context, items []v1.PositionCompensationBoardListItem) positionCompReportData {
	rows := make([]positionCompReportRow, 0, len(items))
	for _, item := range items {
		rows = append(rows, positionCompReportRow{
			EmpCode:          item.EmpCode,
			FullName:         item.FullName,
			Department:       refName(item.Department),
			Position:         refName(item.Position),
			Grade:            refName(item.Grade),
			Skill:            refName(item.Skill),
			ValidFrom:        item.ValidFrom,
			BasicWageMonthly: item.BasicWageMonthly,
			PositionBonus:    item.PositionBonus,
			SkillBonus:       item.SkillBonus,
			EmployeeStatus:   item.EmployeeStatus,
		})
	}
	return positionCompReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

func buildTransferReportData(ctx context.Context, items []v1.TransferListItem) transferReportData {
	rows := make([]transferReportRow, 0, len(items))
	for _, item := range items {
		rows = append(rows, transferReportRow{
			EmpCode:        item.EmpCode,
			FullName:       item.FullName,
			FromDepartment: refName(item.FromDepartment),
			FromLine:       refName(item.FromLine),
			ToDepartment:   refName(item.ToDepartment),
			ToLine:         refName(item.ToLine),
			TransferDate:   item.TransferDate,
		})
	}
	return transferReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

func buildEmployeeUnionReportData(ctx context.Context, items []v1.EmployeeUnionBoardListItem) employeeUnionReportData {
	rows := make([]employeeUnionReportRow, 0, len(items))
	for _, item := range items {
		active := "No"
		if item.IsActive {
			active = "Yes"
		}
		rows = append(rows, employeeUnionReportRow{
			EmpCode:       item.EmpCode,
			FullName:      item.FullName,
			Department:    refName(item.Department),
			Plant:         refName(item.Plant),
			Union:         refName(item.Union),
			LocalNo:       item.LocalNo,
			DateOfJoined:  item.DateOfJoined,
			IsActive:      active,
			ContributeFee: item.ContributeFee,
		})
	}
	return employeeUnionReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

func buildTrainingReportData(ctx context.Context, rows []trainingReportRow) trainingReportData {
	displayRows := make([]trainingReportRow, 0, len(rows))
	for _, row := range rows {
		displayRows = append(displayRows, trainingReportRow{
			SessionDate:      row.SessionDate,
			ProgrammeName:    orDash(row.ProgrammeName),
			Location:         orDash(row.Location),
			Trainer:          orDash(row.Trainer),
			EmpCode:          row.EmpCode,
			FullName:         row.FullName,
			Department:       orDash(row.Department),
			Line:             orDash(row.Line),
			Position:         orDash(row.Position),
			AttendanceStatus: row.AttendanceStatus,
		})
	}
	return trainingReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(displayRows)),
		Rows:            displayRows,
	}
}

func buildDisciplinaryBoardReportData(ctx context.Context, items []v1.DisciplinaryBoardListItem) disciplinaryBoardReportData {
	rows := make([]disciplinaryBoardReportRow, 0, len(items))
	for _, item := range items {
		rows = append(rows, disciplinaryBoardReportRow{
			EmpCode:          item.EmpCode,
			FullName:         item.FullName,
			Department:       refName(item.Department),
			Line:             refName(item.Line),
			Position:         refName(item.Position),
			ReferenceNo:      item.ReferenceNo,
			RecordType:       item.RecordType,
			Severity:         item.Severity,
			IncidentDate:     item.IncidentDate,
			ViolationSummary: item.ViolationSummary,
			Status:           item.Status,
		})
	}
	return disciplinaryBoardReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

func buildEmployeeContractBoardReportData(ctx context.Context, items []v1.EmployeeContractBoardListItem) employeeContractBoardReportData {
	rows := make([]employeeContractBoardReportRow, 0, len(items))
	for _, item := range items {
		rows = append(rows, employeeContractBoardReportRow{
			EmpCode:      item.EmpCode,
			FullName:     item.FullName,
			Department:   refName(item.Department),
			Line:         refName(item.Line),
			Plant:        refName(item.Plant),
			Position:     refName(item.Position),
			ContractType: refName(item.ContractType),
			ContractFrom: item.ContractFrom,
			ContractTo:   item.ContractTo,
			Duration:     item.Duration,
			Status:       item.Status,
			BasicSalary:  item.BasicSalary,
		})
	}
	return employeeContractBoardReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

func buildEmployeeDocumentBoardReportData(ctx context.Context, items []v1.EmployeeDocumentBoardListItem) employeeDocumentBoardReportData {
	rows := make([]employeeDocumentBoardReportRow, 0, len(items))
	for _, item := range items {
		verified := "No"
		if item.IsVerified {
			verified = "Yes"
		}
		rows = append(rows, employeeDocumentBoardReportRow{
			EmpCode:    item.EmpCode,
			FullName:   item.FullName,
			Department: refName(item.Department),
			Line:       refName(item.Line),
			DocType:    item.DocType,
			DocLabel:   item.DocLabel,
			DocNo:      item.DocNo,
			IssuedDate: item.IssuedDate,
			ExpiryDate: item.ExpiryDate,
			IsVerified: verified,
			UploadedAt: item.UploadedAt,
		})
	}
	return employeeDocumentBoardReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

func buildTerminationReportData(ctx context.Context, items []v1.TerminationListItem) terminationReportData {
	rows := make([]terminationReportRow, 0, len(items))
	for _, item := range items {
		notice := item.NoticeDate
		if notice == "" {
			notice = "—"
		}
		rows = append(rows, terminationReportRow{
			EmpCode:           item.EmpCode,
			FullName:          item.FullName,
			Department:        refName(item.Department),
			Plant:             refName(item.Plant),
			TerminationType:   item.TerminationType,
			TerminationDate:   item.TerminationDate,
			NoticeDate:        notice,
			PreviousStatus:    item.PreviousStatus,
			TerminationReason: item.TerminationReason,
		})
	}
	return terminationReportData{
		boardReportMeta: newBoardReportMeta(ctx, len(items)),
		Rows:            rows,
	}
}

// renderBoardReportHTML loads the current tbl_template row for templateType (if any), executes it
// as a Go html/template against data, and falls back to fallbackHTML when no template exists or
// the uploaded file cannot be parsed.
func renderBoardReportHTML(ctx context.Context, templateType string, data any, fallbackHTML func() string) (string, error) {
	templateRow, err := dbkit.Model(ctx, "tbl_template").Where("type", templateType).Where("is_current", true).One()
	if err != nil {
		return "", fmt.Errorf("load board report template: %w", err)
	}
	if templateRow.IsEmpty() {
		return fallbackHTML(), nil
	}

	templatePath := templateRow["path"].String()
	reader, err := storage.Download(ctx, templatePath)
	if err != nil {
		return "", fmt.Errorf("download board report template: %w", err)
	}
	defer reader.Close()
	originalBytes, err := io.ReadAll(reader)
	if err != nil {
		return "", fmt.Errorf("read board report template: %w", err)
	}

	tmpl, err := template.New("board-report").Parse(string(originalBytes))
	if err != nil {
		g.Log().Warningf(ctx, "board report template %s parse failed, using fallback: %v", templateType, err)
		return fallbackHTML(), nil
	}

	var buf bytes.Buffer
	if err := tmpl.Execute(&buf, data); err != nil {
		return "", fmt.Errorf("execute board report template: %w", err)
	}
	return buf.String(), nil
}

func fallbackPositionCompReportHTML(data positionCompReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #0d9488; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Position &amp; Compensation Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Position</th><th>Grade</th><th>Skill</th>
<th>Effective From</th><th>Basic Wage</th><th>Pos. Bonus</th><th>Skill Bonus</th><th>Status</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%.2f</td><td>%.2f</td><td>%.2f</td><td>%s</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Position),
			html.EscapeString(row.Grade),
			html.EscapeString(row.Skill),
			html.EscapeString(row.ValidFrom),
			row.BasicWageMonthly,
			row.PositionBonus,
			row.SkillBonus,
			html.EscapeString(row.EmployeeStatus),
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackTransferReportHTML(data transferReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #1d4ed8; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Transfer Board Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>From Department</th><th>From Line</th>
<th>To Department</th><th>To Line</th><th>Transfer Date</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.FromDepartment),
			html.EscapeString(row.FromLine),
			html.EscapeString(row.ToDepartment),
			html.EscapeString(row.ToLine),
			html.EscapeString(row.TransferDate),
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackTerminationReportHTML(data terminationReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #be123c; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Termination Board Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Plant</th><th>Type</th>
<th>Termination Date</th><th>Notice Date</th><th>Prior Status</th><th>Reason</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Plant),
			html.EscapeString(row.TerminationType),
			html.EscapeString(row.TerminationDate),
			html.EscapeString(row.NoticeDate),
			html.EscapeString(row.PreviousStatus),
			html.EscapeString(row.TerminationReason),
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackDisciplinaryBoardReportHTML(data disciplinaryBoardReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #7c3aed; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Disciplinary Board Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Line</th><th>Position</th>
<th>Reference</th><th>Type</th><th>Severity</th><th>Incident Date</th><th>Violation</th><th>Status</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Line),
			html.EscapeString(row.Position),
			html.EscapeString(row.ReferenceNo),
			html.EscapeString(row.RecordType),
			html.EscapeString(row.Severity),
			html.EscapeString(row.IncidentDate),
			html.EscapeString(row.ViolationSummary),
			html.EscapeString(row.Status),
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackEmployeeContractBoardReportHTML(data employeeContractBoardReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #0d9488; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Employee Contract Board Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Line</th><th>Plant</th><th>Position</th>
<th>Contract Type</th><th>From</th><th>To</th><th>Duration</th><th>Status</th><th>Salary</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td><td>%d</td><td>%s</td><td>%.2f</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Line),
			html.EscapeString(row.Plant),
			html.EscapeString(row.Position),
			html.EscapeString(row.ContractType),
			html.EscapeString(row.ContractFrom),
			html.EscapeString(row.ContractTo),
			row.Duration,
			html.EscapeString(row.Status),
			row.BasicSalary,
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackEmployeeDocumentBoardReportHTML(data employeeDocumentBoardReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #0d9488; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Employee Document Board Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Line</th><th>Doc Type</th>
<th>Label</th><th>Doc No</th><th>Issued</th><th>Expiry</th><th>Verified</th><th>Uploaded</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Line),
			html.EscapeString(row.DocType),
			html.EscapeString(row.DocLabel),
			html.EscapeString(row.DocNo),
			html.EscapeString(row.IssuedDate),
			html.EscapeString(row.ExpiryDate),
			html.EscapeString(row.IsVerified),
			html.EscapeString(row.UploadedAt),
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackEmployeeUnionReportHTML(data employeeUnionReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #0369a1; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Employee Union Board Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Plant</th><th>Union</th>
<th>Local No</th><th>Date Joined</th><th>Active</th><th>Contribute Fee</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td><td>%.2f</td>
</tr>`,
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Plant),
			html.EscapeString(row.Union),
			html.EscapeString(row.LocalNo),
			html.EscapeString(row.DateOfJoined),
			html.EscapeString(row.IsActive),
			row.ContributeFee,
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}

func fallbackTrainingReportHTML(data trainingReportData) string {
	var b strings.Builder
	b.WriteString(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body { font-family: Arial, sans-serif; font-size: 10px; color: #111; }
h1 { font-size: 16px; margin-bottom: 4px; }
p.meta { font-size: 9px; color: #555; margin-top: 0; }
table { width: 100%; border-collapse: collapse; margin-top: 12px; }
th, td { border: 1px solid #ccc; padding: 4px 6px; text-align: left; }
th { background: #0f766e; color: #fff; font-size: 9px; }
tr:nth-child(even) { background: #f8fafc; }
</style></head><body>`)
	b.WriteString(`<h1>Completed Training Report</h1>`)
	b.WriteString(fmt.Sprintf(`<p class="meta">%s | Generated: %s | Rows: %d</p>`,
		html.EscapeString(data.CompanyName), html.EscapeString(data.GeneratedAt), data.RowCount))
	b.WriteString(`<table><thead><tr>
<th>Session Date</th><th>Programme</th><th>Location</th><th>Trainer</th>
<th>Emp Code</th><th>Name</th><th>Department</th><th>Line</th><th>Position</th><th>Attendance</th>
</tr></thead><tbody>`)
	for _, row := range data.Rows {
		b.WriteString(fmt.Sprintf(`<tr>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td>
<td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td>
</tr>`,
			html.EscapeString(row.SessionDate),
			html.EscapeString(row.ProgrammeName),
			html.EscapeString(row.Location),
			html.EscapeString(row.Trainer),
			html.EscapeString(row.EmpCode),
			html.EscapeString(row.FullName),
			html.EscapeString(row.Department),
			html.EscapeString(row.Line),
			html.EscapeString(row.Position),
			html.EscapeString(row.AttendanceStatus),
		))
	}
	b.WriteString(`</tbody></table></body></html>`)
	return b.String()
}
