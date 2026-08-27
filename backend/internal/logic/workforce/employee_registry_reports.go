package workforce

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"html"
	"io"
	"mime"
	"path/filepath"
	"time"

	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/mailmerge"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

// employeeReportData is the shared field set the three report types below draw from — a superset
// of what any single report needs, loaded once per employee rather than three near-duplicate
// loaders. Mirrors buildContractMergeFields/loadEvaluationCardData's existing lookup style
// (contract_print.go, position_compensation_evaluations.go).
type employeeReportData struct {
	EmpCode       string
	FullName      string
	PreferredName string // Khmer/native-script name — employees.preferred_name, "Other / Khmer Name" in the UI
	Gender        string
	DateOfBirth   string
	NationalID    string
	NssfNo        string
	Position      string
	Department    string
	Plant         string
	PlantID       string
	Line          string
	JoinDate      string
	BasicWage     string
	ContractType  string
	PhotoURL      string
}

func loadEmployeeReportData(ctx context.Context, empID string) (*employeeReportData, error) {
	if err := EnsureEmployeeVisible(ctx, empID); err != nil {
		return nil, err
	}
	row, err := dbkit.Model(ctx, "employees").Where("id", empID).One()
	if err != nil {
		return nil, fmt.Errorf("load employee %s: %w", empID, err)
	}
	if row.IsEmpty() {
		return nil, apierr.NotFound(fmt.Sprintf("employee %s not found", empID))
	}

	deptName, _ := lookupOneRefName(ctx, "departments", "name", "code", row["department_id"].String())
	lineName, _ := lookupOneRefName(ctx, "production_lines", "name", "code", row["line_id"].String())
	plantName, _ := lookupOneRefName(ctx, "plants", "name", "code", row["plant_id"].String())
	positionName, _ := lookupOneRefName(ctx, "tbl_position", "name", "", row["position_id"].String())

	// Current contract type, if any — only Labor Ministry Certification's merge fields use this;
	// harmless to load unconditionally for ID Card/NSSF too, avoids a second near-identical loader.
	contractTypeName := ""
	if activeContract, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
		Where("employee_id", empID).Where("status", "ACTIVE").One(); err == nil && !activeContract.IsEmpty() {
		contractTypeName, _ = lookupOneRefName(ctx, "tbl_employment_contract", "name", "", activeContract["employment_contract_id"].String())
	}

	return &employeeReportData{
		EmpCode:       row["emp_code"].String(),
		FullName:      row["full_name"].String(),
		PreferredName: row["preferred_name"].String(),
		Gender:        row["gender"].String(),
		DateOfBirth:   row["date_of_birth"].String(),
		NationalID:    row["national_id"].String(),
		NssfNo:        row["nssf_no"].String(),
		Position:      positionName,
		Department:    deptName,
		Plant:         plantName,
		PlantID:       row["plant_id"].String(),
		Line:          lineName,
		JoinDate:      row["join_date"].String(),
		BasicWage:     fmt.Sprintf("%.2f %s", row["basic_wage_monthly"].Float64(), row["currency"].String()),
		ContractType:  contractTypeName,
		PhotoURL:      row["photo_url"].String(),
	}, nil
}

// loadCompanyName mirrors the identical inline snippet in ContractEvaluationPrintPdf/
// disciplinaryService.PrintPdf — tenants only has a company_name column today, used as the
// company_name token and as company_legal_name's fallback when a plant has no plant_registration
// row (see resolveCompanyIdentityFields, which sources the richer {{company_*}} tokens from
// plant_registration instead).
func loadCompanyName(ctx context.Context) string {
	val, err := dbkit.Model(ctx, "tenants").Where("id", reqctx.TenantID(ctx)).Value("company_name")
	if err != nil || val.String() == "" {
		return "Garment Manufacturing Co., Ltd."
	}
	return val.String()
}

// idCardBranding is the per-plant company identity shown on an Employee ID Card header — the logo
// and Khmer name have no equivalent on `tenants` (loadCompanyName's doc comment: tenants only has a
// single company_name column), but plant_registration already carries exactly this data
// (legal_name/name_khmer/logo, see plant_registration_service.go's Put/UploadLogo) for the Plant
// Registration screen, so the ID card reuses it rather than leaving the fields permanently blank.
type idCardBranding struct {
	NameEN   string
	NameKM   string
	LogoData string // data: URI, empty if the plant has no logo uploaded
}

func loadIDCardBranding(ctx context.Context, companyName, plantID string) idCardBranding {
	branding := idCardBranding{NameEN: companyName}
	if plantID == "" {
		return branding
	}
	reg, err := dbkit.Model(ctx, "plant_registration").Where("plant_id", plantID).One()
	if err != nil || reg.IsEmpty() {
		return branding
	}
	if legalName := reg["legal_name"].String(); legalName != "" {
		branding.NameEN = legalName
	}
	branding.NameKM = reg["name_khmer"].String()
	if logoKey := reg["logo"].String(); logoKey != "" {
		if dataURI, err := downloadAsDataURI(ctx, logoKey); err == nil {
			branding.LogoData = dataURI
		}
	}
	return branding
}

// downloadAsDataURI embeds a stored image (plant logo, employee photo) directly into the generated
// HTML as base64 rather than a presigned URL — the HTML is converted to PDF by a headless
// LibreOffice subprocess (pdfconvert.ToPDF) that has no reason to have network/MinIO access, and a
// presigned URL's short expiry (storage.PresignedDownloadURL, 30s convention everywhere else in this
// file) could easily lapse before conversion runs anyway.
func downloadAsDataURI(ctx context.Context, objectKey string) (string, error) {
	reader, err := storage.Download(ctx, objectKey)
	if err != nil {
		return "", fmt.Errorf("download %s: %w", objectKey, err)
	}
	defer reader.Close()
	data, err := io.ReadAll(reader)
	if err != nil {
		return "", fmt.Errorf("read %s: %w", objectKey, err)
	}
	mimeType := mime.TypeByExtension(filepath.Ext(objectKey))
	if mimeType == "" {
		mimeType = "image/jpeg"
	}
	return fmt.Sprintf("data:%s;base64,%s", mimeType, base64.StdEncoding.EncodeToString(data)), nil
}

func uploadAndPresignReport(ctx context.Context, pdfBytes []byte, keyPrefix string) (string, error) {
	key := fmt.Sprintf("tenants/%s/reports/%s-%s.pdf", reqctx.TenantID(ctx), keyPrefix, uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return "", fmt.Errorf("upload %s pdf: %w", keyPrefix, err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return "", fmt.Errorf("presign %s pdf: %w", keyPrefix, err)
	}
	return url, nil
}

// idCardCSS is shared by the single-card and bulk-sheet documents built below.
//
// LibreOffice's HTML->PDF filter (pdfconvert.ToPDF) honors less CSS than a browser does — see the
// comments on buildIDCard / IDCardPrint for the specific properties it silently drops (div borders,
// max-width/max-height on <img>, nested-table width). The rules below stick to properties it honors:
// @page size, table cell padding/border via HTML attributes, table-layout, width/height on <img> via
// both CSS and HTML attributes. Any new property here must be confirmed by rendering the actual PDF
// (pdftoppm -> PNG), not assumed from browser behavior.
const idCardCSS = `
  @page { size: A4 landscape; margin: 10mm; }
  body { font-family: "Liberation Sans", "DejaVu Sans", sans-serif; margin: 0; padding: 0; background-color: #ffffff; }
  .sheet-table { width: 100%; border-collapse: separate; border-spacing: 8px; table-layout: fixed; }
  .sheet-table td { width: 32%; vertical-align: top; }
  /* The card's 15px padding comes from the outer sheet-table's cellpadding HTML attribute (reliable
     in LibreOffice), not from this div's CSS padding — div padding is honored inconsistently by the
     filter, so .card itself carries no padding and the HTML attribute is the single source of truth. */
  .card { box-sizing: border-box; width: 100%; padding: 0; background-color: #ffffff; page-break-inside: avoid; }
  .card-header-table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
  .card-header-table td { border: none; padding: 10px; vertical-align: middle; }
  .logo-cell { width: 22%; }
  .logo-img { width: 50px; height: 50px; object-fit: contain; }
  .company-cell { font-size: 12px; font-weight: bold; text-transform: uppercase; color: #0f172a; text-align: left; padding: 10px !important; }
  .company-km { font-size: 10.5px; text-align: center; color: #334155; padding: 10px; }
  .card-title { font-size: 11px; font-weight: bold; text-align: center; letter-spacing: 0.5px; color: #ffffff; background-color: #1e293b; border-radius: 4px; padding: 10px; margin: 4px 0 8px 0; }
  .body-table { width: 100%; border-collapse: collapse; }
  .body-table td { padding: 10px; font-size: 10.5px; color: #1e293b; vertical-align: top; }
  /* .photo-cell padding (15px) must win over .body-table td's 10px — !important mirrors the same
     trick used on .company-cell above, since .body-table td outranks a bare .photo-cell by
     specificity. The photo cell is wider than the old 90x110 badge warranted, to fit a 200x300 photo. */
  .photo-cell { width: 60%; text-align: center; vertical-align: middle; padding: 15px !important; }
  .photo-cell.empty { border: 1.5px dashed #94a3b8; color: #94a3b8; font-size: 8px; }
  .photo-img { width: 200px; height: 300px; object-fit: cover; border: 1px solid #cbd5e1; }
  .field-label { font-weight: bold; width: 40%; color: #334155; }
`

// buildIDCard renders one card's markup — header (plant logo + legal name, Khmer name, title) over
// a body table whose first cell (the photo) spans every field row via rowspan, matching the layout
// spec: logo+company name (EN) row, company name (Khmer) row, "EMPLOYEE ID CARD" title row, then
// Employee ID / Employee Name / Employee Name (Khmer) / Date of Joined / Production Line / Position
// each on its own row beside the merged photo cell.
func buildIDCard(ctx context.Context, branding idCardBranding, data *employeeReportData) string {
	photoCellClass := "photo-cell empty"
	photoCellContent := "No Photo"
	if data.PhotoURL != "" {
		if dataURI, err := downloadAsDataURI(ctx, data.PhotoURL); err == nil {
			photoCellClass = "photo-cell"
			// width/height HTML attributes mirror the logo img below — LibreOffice's HTML->PDF filter
			// (pdfconvert.ToPDF) renders <img> at source-pixel size if width/height are only in CSS, so
			// the 200x300 sizing is asserted in both the .photo-img CSS class and these HTML attributes.
			photoCellContent = `<img class="photo-img" width="200" height="300" src="` + dataURI + `" alt="photo">`
		}
	}
	logoCell := ""
	if branding.LogoData != "" {
		// width/height HTML attributes, not just the CSS class — LibreOffice's HTML->PDF filter
		// (pdfconvert.ToPDF) ignores max-width/max-height on <img> and renders it at the source
		// image's native pixel size otherwise (confirmed live: a large uploaded plant logo filled
		// most of the card before this fix).
		logoCell = `<img class="logo-img" width="50" height="50" src="` + branding.LogoData + `" alt="logo">`
	}

	// buildIDCard deliberately returns a plain <div class="card"> with no border of its own — a
	// <table> nested inside it (tried and reverted) breaks the bulk sheet's 3-cards-per-row layout
	// under LibreOffice's HTML->PDF filter (pdfconvert.ToPDF): a nested table ignores the parent
	// sheet-table td's 32% width and forces one card per row instead (confirmed live). The border
	// is drawn by the caller instead, on the un-nested <table> that already lays each card out
	// correctly — see IDCardPrint's sheet-table.
	return `
      <div class="card">
        <table class="card-header-table">
          <tr>
            <td class="logo-cell">` + logoCell + `</td>
            <td class="company-cell">` + html.EscapeString(branding.NameEN) + `</td>
          </tr>
        </table>
        <div class="company-km">` + html.EscapeString(branding.NameKM) + `</div>
        <div class="card-title">EMPLOYEE ID CARD</div>
        <table class="body-table">
          <tr>
            <td class="` + photoCellClass + `" rowspan="6">` + photoCellContent + `</td>
            <td class="field-label">Employee ID</td><td>` + html.EscapeString(data.EmpCode) + `</td>
          </tr>
          <tr><td class="field-label">Employee Name</td><td>` + html.EscapeString(data.FullName) + `</td></tr>
          <tr><td class="field-label">Employee Name (Khmer)</td><td>` + html.EscapeString(data.PreferredName) + `</td></tr>
          <tr><td class="field-label">Date of Joined</td><td>` + html.EscapeString(data.JoinDate) + `</td></tr>
          <tr><td class="field-label">Production Line</td><td>` + html.EscapeString(data.Line) + `</td></tr>
          <tr><td class="field-label">Position</td><td>` + html.EscapeString(data.Position) + `</td></tr>
        </table>
      </div>`
}

// IDCardPrint always renders through the built-in HTML->PDF path (never the mailmerge engine) —
// mailmerge is plain text substitution and can't embed the employee's photo, but this card design
// requires a real photo cell, so text-only ODT mailmerge can't produce it. A tenant's uploaded
// EMPLOYEE_ID_CARD template (Template Settings) therefore stays a visual reference/download only,
// not a live render source, unlike NSSF_FORM/LABOR_MINISTRY_CERTIFICATION (printSingleEmployeeReport).
// One employee selected -> a single centered card; more than one -> a 3-cards-per-row sheet, since
// ID cards are the one report of the three genuinely meant to be generated/printed in bulk.
func (s *employeeRegistryService) IDCardPrint(ctx context.Context, req *v1.EmployeeIDCardPrintReq) (*v1.EmployeeIDCardPrintRes, error) {
	if len(req.EmployeeIDs) == 0 {
		return nil, apierr.Validation("employee_ids is required")
	}

	var htmlContent string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		companyName := loadCompanyName(ctx)
		brandingByPlant := map[string]idCardBranding{}
		brandingFor := func(plantID string) idCardBranding {
			if b, ok := brandingByPlant[plantID]; ok {
				return b
			}
			b := loadIDCardBranding(ctx, companyName, plantID)
			brandingByPlant[plantID] = b
			return b
		}

		var body bytes.Buffer
		if len(req.EmployeeIDs) == 1 {
			data, err := loadEmployeeReportData(ctx, req.EmployeeIDs[0])
			if err != nil {
				return err
			}
			// border="1" is an HTML attribute, not CSS — see the sheet-table border comment below;
			// same reason this single-card path uses a 1-cell table instead of the plain div it used
			// before (a <div>'s border never renders through pdfconvert.ToPDF's LibreOffice filter).
			// cellpadding="15" carries the card's 15px padding (see idCardCSS's .card comment — HTML
			// attribute, not div CSS, because LibreOffice honors it reliably). Width widened from 420px
			// to 520px so the now-200px-wide photo and 10px-padded field cells aren't cramped; the single
			// centered card deliberately keeps a fixed width rather than the bulk sheet's 32% grid.
			body.WriteString(`<table border="1" cellpadding="15" cellspacing="0" style="width: 520px; margin: 0 auto;"><tr><td>` +
				buildIDCard(ctx, brandingFor(data.PlantID), data) + `</td></tr></table>`)
			if err := audit.LogRecordAction(ctx, req.EmployeeIDs[0], consts.AuditActionPIIAccess, "employee id card report generated"); err != nil {
				return err
			}
		} else {
			// border="1" cellpadding="15" are HTML attributes, not CSS — LibreOffice's HTML->PDF
			// filter (pdfconvert.ToPDF) drops the .card div's CSS border entirely (confirmed live),
			// so each card's border comes from this un-nested table's native border attribute
			// instead (renders a border around every <td>, i.e. around each card) rather than from a
			// table nested inside buildIDCard (tried and reverted — nesting broke the per-row layout,
			// see buildIDCard's comment). cellpadding="15" carries the card's 15px padding (HTML
			// attribute, not div CSS — see idCardCSS's .card comment); the sheet lays out 3 cards per
			// row at 32% width each (96% + the 8px border-spacing gaps) on the landscape A4 page.
			body.WriteString(`<table class="sheet-table" border="1" cellpadding="15" cellspacing="8">`)
			const cardsPerRow = 3
			var row []string
			flushRow := func(cells []string) {
				body.WriteString(`
    <tr>`)
				for _, c := range cells {
					body.WriteString(`<td>` + c + `</td>`)
				}
				// Pad a short final row with empty <td>s so every <tr> has 3 columns — keeps the
				// table's column widths uniform (32% each) on the last row instead of letting the
				// remaining 1-2 cards stretch to fill a partial row.
				for i := len(cells); i < cardsPerRow; i++ {
					body.WriteString(`<td></td>`)
				}
				body.WriteString(`</tr>`)
			}
			for _, empID := range req.EmployeeIDs {
				data, err := loadEmployeeReportData(ctx, empID)
				if err != nil {
					return err
				}
				row = append(row, buildIDCard(ctx, brandingFor(data.PlantID), data))
				if len(row) == cardsPerRow {
					flushRow(row)
					row = nil
				}
				if err := audit.LogRecordAction(ctx, empID, consts.AuditActionPIIAccess, "employee id card report generated"); err != nil {
					return err
				}
			}
			if len(row) > 0 {
				flushRow(row)
			}
			body.WriteString(`
  </table>`)
		}

		htmlContent = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>` + idCardCSS + `</style>
</head>
<body>
  ` + body.String() + `
</body>
</html>`
		return nil
	})
	if err != nil {
		return nil, err
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, "id-card-report.html", []byte(htmlContent))
	if err != nil {
		return nil, apierr.Internal("id card report pdf conversion failed: " + err.Error())
	}

	url, err := uploadAndPresignReport(ctx, pdfBytes, "id-card")
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeIDCardPrintRes{URL: url, ExpiresInSeconds: 30}, nil
}

// LaborMinistryCertificationPrint is deliberately single-employee only (see
// LaborMinistryCertificationPrintReq's doc comment) — mirrors disciplinaryService.PrintPdf's
// single-document shape: a current LABOR_MINISTRY_CERTIFICATION template mailmerges real data in;
// no template yet falls back to a built-in single-document HTML layout.
func (s *employeeRegistryService) LaborMinistryCertificationPrint(ctx context.Context, req *v1.LaborMinistryCertificationPrintReq) (*v1.LaborMinistryCertificationPrintRes, error) {
	url, err := printSingleEmployeeReport(ctx, req.ID, "LABOR_MINISTRY_CERTIFICATION", "labor-ministry-certification", "Job Certification for Labor Ministry", buildLaborMinistryFields)
	if err != nil {
		return nil, err
	}
	return &v1.LaborMinistryCertificationPrintRes{URL: url, ExpiresInSeconds: 30}, nil
}

// NssfFormPrint — same shape as LaborMinistryCertificationPrint, type NSSF_FORM.
func (s *employeeRegistryService) NssfFormPrint(ctx context.Context, req *v1.NssfFormPrintReq) (*v1.NssfFormPrintRes, error) {
	url, err := printSingleEmployeeReport(ctx, req.ID, "NSSF_FORM", "nssf-form", "NSSF Form", buildNssfFields)
	if err != nil {
		return nil, err
	}
	return &v1.NssfFormPrintRes{URL: url, ExpiresInSeconds: 30}, nil
}

// resolveCompanyIdentityFields fills the tenant/company-identity merge tokens the drafted
// LABOR_MINISTRY_CERTIFICATION_SAMPLE/NSSF_FORM_SAMPLE templates reference (NewTemplateModal.tsx:
// 115-152) from plant_registration — the same table loadIDCardBranding already draws
// legal_name/name_khmer/logo from for the ID Card report. plant_registration's tin,
// registration_no, owner_name, general_manager_name, hr_manager_name, address, name_khmer, and
// enterprise_nature columns map 1:1 onto these tokens, so this is a lookup, not a schema gap
// (corrects this file's earlier "no backend data source" claim in
// todos/Employee_List_Actions_Dropdown_Wire_Report_Generation_backend_frontend.md). Falls back to
// blank fields — same as before — only when the employee's plant has no plant_registration row
// yet (a plant that never went through Plant Registration setup); company_legal_name still
// defaults to the tenant's company_name in that case since it's the one field always available.
func resolveCompanyIdentityFields(ctx context.Context, companyName, plantID string) map[string]string {
	fields := map[string]string{
		"company_legal_name":      companyName,
		"company_name_khmer":      "",
		"company_address":         "",
		"company_tin":             "",
		"company_registration_no": "",
		"enterprise_nature":       "",
		"owner_name":              "",
		"general_manager_name":    "",
		"hr_manager_name":         "",
	}
	if plantID == "" {
		return fields
	}
	reg, err := dbkit.Model(ctx, "plant_registration").Where("plant_id", plantID).One()
	if err != nil || reg.IsEmpty() {
		return fields
	}
	if legalName := reg["legal_name"].String(); legalName != "" {
		fields["company_legal_name"] = legalName
	}
	fields["company_name_khmer"] = reg["name_khmer"].String()
	fields["company_address"] = reg["address"].String()
	fields["company_tin"] = reg["tin"].String()
	fields["company_registration_no"] = reg["registration_no"].String()
	fields["enterprise_nature"] = reg["enterprise_nature"].String()
	fields["owner_name"] = reg["owner_name"].String()
	fields["general_manager_name"] = reg["general_manager_name"].String()
	fields["hr_manager_name"] = reg["hr_manager_name"].String()
	return fields
}

func buildLaborMinistryFields(ctx context.Context, companyName, issuedDate string, data *employeeReportData) map[string]string {
	fields := resolveCompanyIdentityFields(ctx, companyName, data.PlantID)
	fields["company_name"] = companyName
	fields["emp_code"] = data.EmpCode
	fields["full_name"] = data.FullName
	fields["gender"] = data.Gender
	fields["date_of_birth"] = data.DateOfBirth
	fields["national_id"] = data.NationalID
	fields["position"] = data.Position
	fields["department"] = data.Department
	fields["join_date"] = data.JoinDate
	fields["basic_wage_monthly"] = data.BasicWage
	fields["contract_type"] = data.ContractType
	fields["generated_date"] = issuedDate
	return fields
}

func buildNssfFields(ctx context.Context, companyName, issuedDate string, data *employeeReportData) map[string]string {
	fields := resolveCompanyIdentityFields(ctx, companyName, data.PlantID)
	fields["company_name"] = companyName
	fields["emp_code"] = data.EmpCode
	fields["full_name"] = data.FullName
	fields["gender"] = data.Gender
	fields["date_of_birth"] = data.DateOfBirth
	fields["national_id"] = data.NationalID
	fields["nssf_no"] = data.NssfNo
	fields["join_date"] = data.JoinDate
	fields["position"] = data.Position
	fields["department"] = data.Department
	fields["basic_wage_monthly"] = data.BasicWage
	fields["issued_date"] = issuedDate
	return fields
}

// printSingleEmployeeReport is the shared body behind LaborMinistryCertificationPrint and
// NssfFormPrint — both are the exact same shape (resolve one tbl_template row by type, mailmerge
// or HTML-fallback, audit-log, upload+presign), differing only in the template type, storage key
// prefix, HTML fallback title, and which merge fields apply.
func printSingleEmployeeReport(
	ctx context.Context,
	employeeID, templateType, keyPrefix, htmlTitle string,
	buildFields func(ctx context.Context, companyName, issuedDate string, data *employeeReportData) map[string]string,
) (string, error) {
	var pdfBytes []byte
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		companyName := loadCompanyName(ctx)
		issuedDate := time.Now().Format("2006-01-02")

		data, err := loadEmployeeReportData(ctx, employeeID)
		if err != nil {
			return err
		}

		templateRow, err := dbkit.Model(ctx, "tbl_template").Where("type", templateType).Where("is_current", true).One()
		if err != nil {
			return fmt.Errorf("load template: %w", err)
		}

		fields := buildFields(ctx, companyName, issuedDate, data)

		if !templateRow.IsEmpty() {
			templatePath := templateRow["path"].String()
			reader, err := storage.Download(ctx, templatePath)
			if err != nil {
				return fmt.Errorf("download template: %w", err)
			}
			defer reader.Close()
			originalBytes, err := io.ReadAll(reader)
			if err != nil {
				return fmt.Errorf("read template bytes: %w", err)
			}

			mergedBytes, ok, err := mailmerge.Merge(templatePath, originalBytes, fields)
			if err != nil {
				return fmt.Errorf("template mailmerge failed: %w", err)
			}
			if !ok {
				mergedBytes = originalBytes
			}

			pdfBytes, err = pdfconvert.ToPDF(ctx, templatePath, mergedBytes)
			if err != nil {
				return fmt.Errorf("template pdf conversion failed: %w", err)
			}
		} else {
			var doc bytes.Buffer
			doc.WriteString(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: "Liberation Sans", "DejaVu Sans", sans-serif; margin: 0; padding: 0; background-color: #ffffff; }
  .container { box-sizing: border-box; width: 100%; max-width: 700px; margin: 20px auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 12px; background-color: #ffffff; }
  .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #1e293b; padding-bottom: 10px; }
  .header h3 { margin: 0 0 6px 0; font-size: 15px; text-transform: uppercase; font-weight: bold; color: #1e293b; }
  .header h4 { margin: 0; font-size: 11px; font-weight: 600; color: #475569; }
  .info-table { width: 100%; border-collapse: collapse; }
  .info-table td { padding: 6px 4px; font-size: 11px; color: #334155; border-bottom: 1px solid #e2e8f0; }
  .info-table td.label { font-weight: bold; width: 40%; color: #1e293b; }
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h3>` + html.EscapeString(companyName) + `</h3>
      <h4>` + html.EscapeString(htmlTitle) + `</h4>
    </div>
    <table class="info-table">`)
			for _, key := range orderedFieldKeys(fields) {
				doc.WriteString(`
      <tr><td class="label">` + html.EscapeString(fieldLabel(key)) + `</td><td>` + html.EscapeString(fields[key]) + `</td></tr>`)
			}
			doc.WriteString(`
    </table>
  </div>
</body>
</html>`)

			pdfBytes, err = pdfconvert.ToPDF(ctx, keyPrefix+"-report.html", doc.Bytes())
			if err != nil {
				return apierr.Internal(htmlTitle + " pdf conversion failed: " + err.Error())
			}
		}

		return audit.LogRecordAction(ctx, employeeID, consts.AuditActionPIIAccess, htmlTitle+" report generated")
	})
	if err != nil {
		return "", err
	}
	return uploadAndPresignReport(ctx, pdfBytes, keyPrefix)
}

// orderedFieldKeys/fieldLabel exist only so the no-template HTML fallback prints merge fields in a
// stable, readable order with human labels instead of dumping a Go map in random iteration order.
var reportFieldOrder = []string{
	"company_name", "emp_code", "full_name", "gender", "date_of_birth", "national_id", "nssf_no",
	"position", "department", "join_date", "basic_wage_monthly", "contract_type", "issued_date", "generated_date",
}

var reportFieldLabels = map[string]string{
	"company_name":       "Company",
	"emp_code":           "Employee Code",
	"full_name":          "Full Name",
	"gender":             "Gender",
	"date_of_birth":      "Date of Birth",
	"national_id":        "National ID",
	"nssf_no":            "NSSF No",
	"position":           "Position",
	"department":         "Department",
	"join_date":          "Join Date",
	"basic_wage_monthly": "Basic Wage",
	"contract_type":      "Contract Type",
	"issued_date":        "Issued Date",
	"generated_date":     "Generated Date",
}

func orderedFieldKeys(fields map[string]string) []string {
	keys := make([]string, 0, len(fields))
	for _, k := range reportFieldOrder {
		if _, ok := fields[k]; ok {
			keys = append(keys, k)
		}
	}
	return keys
}

func fieldLabel(key string) string {
	if label, ok := reportFieldLabels[key]; ok {
		return label
	}
	return key
}
