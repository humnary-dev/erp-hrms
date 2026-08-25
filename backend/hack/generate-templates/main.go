package main

import (
	"bytes"
	"context"
	"database/sql"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/factoryhrms/hrms-backend/utility/mailmerge"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
	"github.com/google/uuid"
	_ "github.com/lib/pq"
)

func main() {
	ctx := context.Background()

	// 1. Initialize Storage Client (MinIO / S3)
	s3Endpoint := os.Getenv("S3_ENDPOINT")
	if s3Endpoint == "" {
		s3Endpoint = "http://localhost:9000"
	}
	s3Bucket := os.Getenv("S3_BUCKET")
	if s3Bucket == "" {
		s3Bucket = "hrms-dev-documents"
	}
	s3AccessKey := os.Getenv("S3_ACCESS_KEY_ID")
	if s3AccessKey == "" {
		s3AccessKey = "dev"
	}
	s3SecretKey := os.Getenv("S3_SECRET_ACCESS_KEY")
	if s3SecretKey == "" {
		s3SecretKey = "dev_minio_secret"
	}

	storageClient, err := storage.New(storage.Config{
		Endpoint:        s3Endpoint,
		Region:          "us-east-1",
		Bucket:          s3Bucket,
		AccessKeyID:     s3AccessKey,
		SecretAccessKey: s3SecretKey,
		UseSSL:          false,
	})
	if err != nil {
		log.Fatalf("init storage: %v", err)
	}
	storage.Init(storageClient)

	// 2. Open DB connection
	db, err := sql.Open("postgres", dsn())
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatalf("db ping failed: %v", err)
	}

	sofficeBin := os.Getenv("PDFCONVERT_LIBREOFFICE_BIN")
	if sofficeBin == "" {
		sofficeBin = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
	}
	if _, err := os.Stat(sofficeBin); os.IsNotExist(err) {
		log.Fatalf("soffice binary not found at %s", sofficeBin)
	}

	outDir := filepath.Join("manifest", "templates")
	if err := os.MkdirAll(outDir, 0755); err != nil {
		log.Fatalf("mkdir %s: %v", outDir, err)
	}

	tmpDir, err := os.MkdirTemp("", "tplgen-*")
	if err != nil {
		log.Fatalf("mktemp: %v", err)
	}
	defer os.RemoveAll(tmpDir)

	templates := []struct {
		BaseName  string
		Name      string
		OtherName string
		Type      string
		HTML      string
		TestVars  map[string]string
	}{
		{
			BaseName:  "employee_id_card",
			Name:      "Standard Employee ID Card",
			OtherName: "ប័ណ្ណសម្គាល់ខ្លួនបុគ្គលិកស្តង់ដារ",
			Type:      "EMPLOYEE_ID_CARD",
			HTML:      htmlEmployeeIDCard(),
			TestVars: map[string]string{
				"company_name":  "Grand Union Garment Manufacturing Ltd.",
				"emp_code":      "EMP-00142",
				"full_name":     "Chan Vicheka (ចាន់ វិច្ឆិកា)",
				"gender":        "Female / ស្រី",
				"date_of_birth": "1996-05-12",
				"national_id":   "010982341",
				"position":      "Senior Quality Inspector",
				"department":    "Quality Assurance",
				"plant":         "Phnom Penh Main Plant (Plant 01)",
				"line":          "Inspection Line B",
				"join_date":     "2023-02-15",
				"issued_date":   "2026-08-25",
			},
		},
		{
			BaseName:  "labor_ministry_certification",
			Name:      "Job Certification for Labor Ministry",
			OtherName: "លិខិតបញ្ជាក់ការងារជូនក្រសួងការងារ",
			Type:      "LABOR_MINISTRY_CERTIFICATION",
			HTML:      htmlLaborMinistryCertification(),
			TestVars: map[string]string{
				"company_legal_name":      "Grand Union Garment Manufacturing Ltd.",
				"company_name_khmer":      "ហ្គ្រេន យូញៀន ហ្គាម៉ិន មេនូហ្វេកឈឺរីង អិលធីឌី",
				"company_address":         "Veng Sreng Blvd, Sangkat Chom Chao, Khan Por Senchey, Phnom Penh, Cambodia",
				"company_tin":             "K008-901823741",
				"company_registration_no": "MOLVT-REG-2021-0842",
				"enterprise_nature":       "Garment and Textile Manufacturing",
				"owner_name":              "Mr. Chen Wei",
				"general_manager_name":    "Mr. Robert Davis",
				"hr_manager_name":         "Mrs. Keo Sreymom",
				"emp_code":                "EMP-00142",
				"full_name":               "Chan Vicheka (ចាន់ វិច្ឆិកា)",
				"gender":                  "Female / ស្រី",
				"date_of_birth":           "1996-05-12",
				"national_id":             "010982341",
				"position":                "Senior Quality Inspector",
				"department":              "Quality Assurance",
				"join_date":               "2023-02-15",
				"basic_wage_monthly":      "$380.00",
				"contract_type":           "Permanent (UDC)",
				"generated_date":          "2026-08-25",
			},
		},
		{
			BaseName:  "nssf_form",
			Name:      "NSSF Employee Declaration Form",
			OtherName: "ទម្រង់ប្រកាសព័ត៌មានបុគ្គលិក ប.ស.ស.",
			Type:      "NSSF_FORM",
			HTML:      htmlNSSFForm(),
			TestVars: map[string]string{
				"company_legal_name":      "Grand Union Garment Manufacturing Ltd.",
				"company_name_khmer":      "ហ្គ្រេន យូញៀន ហ្គាម៉ិន មេនូហ្វេកឈឺរីង អិលធីឌី",
				"company_address":         "Veng Sreng Blvd, Sangkat Chom Chao, Khan Por Senchey, Phnom Penh, Cambodia",
				"company_tin":             "K008-901823741",
				"company_registration_no": "MOLVT-REG-2021-0842",
				"hr_manager_name":         "Mrs. Keo Sreymom",
				"emp_code":                "EMP-00142",
				"full_name":               "Chan Vicheka (ចាន់ វិច្ឆិកា)",
				"gender":                  "Female / ស្រី",
				"date_of_birth":           "1996-05-12",
				"national_id":             "010982341",
				"nssf_no":                 "NSSF-88239102",
				"join_date":               "2023-02-15",
				"position":                "Senior Quality Inspector",
				"department":              "Quality Assurance",
				"basic_wage_monthly":      "$380.00",
				"issued_date":             "2026-08-25",
			},
		},
	}

	for _, tpl := range templates {
		htmlPath := filepath.Join(tmpDir, tpl.BaseName+".html")
		if err := os.WriteFile(htmlPath, []byte(tpl.HTML), 0644); err != nil {
			log.Fatalf("write html for %s: %v", tpl.BaseName, err)
		}

		// Convert HTML to ODT using LibreOffice
		odtFilename := tpl.BaseName + ".odt"
		targetODT := filepath.Join(outDir, odtFilename)
		_ = os.Remove(targetODT)

		cmd := exec.Command(sofficeBin, "--headless", "--writer", "--convert-to", "odt", "--outdir", outDir, htmlPath)
		if out, err := cmd.CombinedOutput(); err != nil {
			log.Fatalf("soffice conversion to odt failed for %s: %v (out: %s)", tpl.BaseName, err, string(out))
		}

		odtBytes, err := os.ReadFile(targetODT)
		if err != nil {
			log.Fatalf("read generated odt %s: %v", targetODT, err)
		}
		fmt.Printf("✓ Generated valid ODT file: %s (%d bytes)\n", targetODT, len(odtBytes))

		// 1. Verify mailmerge matches
		mergedODT, ok, err := mailmerge.Merge(odtFilename, odtBytes, tpl.TestVars)
		if err != nil || !ok {
			log.Fatalf("mailmerge verification failed for %s: ok=%v, err=%v", odtFilename, ok, err)
		}
		fmt.Printf("✓ mailmerge.Merge successfully matched all tokens in %s\n", odtFilename)

		// 2. Verify PDF conversion of original template and merged template
		tplPdf, err := pdfconvert.ToPDF(ctx, odtFilename, odtBytes)
		if err != nil {
			log.Fatalf("pdfconvert of template %s failed: %v", odtFilename, err)
		}
		fmt.Printf("✓ Converted template to PDF (%d bytes)\n", len(tplPdf))

		mergedPdf, err := pdfconvert.ToPDF(ctx, odtFilename, mergedODT)
		if err != nil {
			log.Fatalf("pdfconvert of merged %s failed: %v", odtFilename, err)
		}
		fmt.Printf("✓ Converted merged document to PDF (%d bytes)\n", len(mergedPdf))

		// 3. Upload to Dev Tenant in MinIO + PostgreSQL
		uploadTemplate(ctx, db, tpl.Name, tpl.OtherName, tpl.Type, odtFilename, odtBytes, tplPdf)
	}

	fmt.Println("\n========================================================")
	fmt.Println("🎉 ALL 3 REPORT TEMPLATES GENERATED & UPLOADED TO DEV DB!")
	fmt.Println("========================================================")
}

func uploadTemplate(ctx context.Context, db *sql.DB, name, otherName, templateType, filename string, odtBytes, pdfBytes []byte) {
	tenantID := "00000000-0000-0000-0000-000000000001"
	userID := "00000000-0000-0000-0000-000000000101"

	objectKey := fmt.Sprintf("tenants/%s/templates/%s-%s", tenantID, uuid.NewString(), filename)
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(odtBytes), int64(len(odtBytes)), "application/vnd.oasis.opendocument.text"); err != nil {
		log.Fatalf("MinIO upload failed for %s: %v", filename, err)
	}

	var pdfKey string
	if len(pdfBytes) > 0 {
		pdfKey = fmt.Sprintf("tenants/%s/templates/%s.pdf", tenantID, uuid.NewString())
		if _, err := storage.Upload(ctx, pdfKey, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
			log.Fatalf("MinIO PDF upload failed: %v", err)
		}
	}

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		log.Fatalf("begin tx: %v", err)
	}
	defer tx.Rollback()

	// Set tenant context for RLS
	if _, err := tx.ExecContext(ctx, "SELECT set_config('app.current_tenant', $1, true)", tenantID); err != nil {
		log.Fatalf("set tenant config: %v", err)
	}

	// Supersede existing is_current rows for this type
	if _, err := tx.ExecContext(ctx, "UPDATE tbl_template SET is_current = false WHERE tenant_id = $1 AND type = $2 AND is_current = true", tenantID, templateType); err != nil {
		log.Fatalf("supersede previous: %v", err)
	}

	id := uuid.NewString()
	insertQuery := `
		INSERT INTO tbl_template (
			id, tenant_id, name, other_name, type, path, pdf_path, mime_type, is_current, overridden_by_admin, uploaded_by
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
	`
	if _, err := tx.ExecContext(ctx, insertQuery,
		id, tenantID, name, otherName, templateType, objectKey, pdfKey, "application/vnd.oasis.opendocument.text", true, false, userID,
	); err != nil {
		log.Fatalf("insert template: %v", err)
	}

	if err := tx.Commit(); err != nil {
		log.Fatalf("commit tx: %v", err)
	}

	fmt.Printf("✓ Seeded DB row: %s (id: %s, type: %s, has_pdf: %v)\n\n", name, id, templateType, pdfKey != "")
}

func dsn() string {
	return fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=%s",
		getenv("DB_USER", "hrms"),
		getenv("DB_PASSWORD", "hrms_dev_password"),
		getenv("DB_HOST", "localhost"),
		getenv("DB_PORT", "5433"),
		getenv("DB_NAME", "hrms_workforce"),
		getenv("DB_SSLMODE", "disable"),
	)
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func htmlEmployeeIDCard() string {
	return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: "Arial", "Khmer OS", sans-serif; font-size: 10pt; color: #1e293b; margin: 0.5cm; }
  .header-box { text-align: center; margin-bottom: 12px; }
  .title { font-size: 14pt; font-weight: bold; margin: 0; color: #0f172a; }
  .subtitle { font-size: 11pt; font-weight: bold; margin: 3px 0; color: #334155; }
  .company { font-size: 12pt; font-weight: bold; margin: 4px 0 10px 0; color: #0284c7; }
  .card-table { width: 100%; border: 1.5px solid #64748b; border-collapse: collapse; margin-top: 5px; }
  .card-table td { padding: 8px 10px; border: 1px solid #cbd5e1; vertical-align: top; }
  .photo-cell { width: 30%; text-align: center; vertical-align: middle; background-color: #f8fafc; }
  .photo-box { width: 110px; height: 140px; border: 1.5px dashed #94a3b8; display: inline-block; line-height: 140px; color: #64748b; font-size: 9pt; background: #ffffff; margin: 10px 0; }
  .label { font-weight: bold; color: #334155; width: 40%; }
  .info-table { width: 100%; border-collapse: collapse; }
  .info-table td { border: none; padding: 3px 0; font-size: 9.5pt; }
  .footer-sig { margin-top: 15px; width: 100%; }
  .footer-sig td { border: none; text-align: center; font-size: 8.5pt; color: #64748b; }
</style>
</head>
<body>
<div class="header-box">
  <div class="title">EMPLOYEE IDENTIFICATION CARD</div>
  <div class="subtitle">ប័ណ្ណសម្គាល់ខ្លួនបុគ្គលិក / 员工工牌</div>
  <div class="company">{{company_name}}</div>
</div>

<table class="card-table">
  <tr>
    <td class="photo-cell">
      <div class="photo-box">[ PHOTO / រូបថត ]</div>
      <div style="font-size: 8pt; color: #64748b;">3 cm x 4 cm</div>
    </td>
    <td style="width: 70%; padding: 10px 14px;">
      <table class="info-table">
        <tr>
          <td class="label">Employee Code (លេខកូដ):</td>
          <td><b>{{emp_code}}</b></td>
        </tr>
        <tr>
          <td class="label">Full Name (ឈ្មោះពេញ):</td>
          <td><b>{{full_name}}</b></td>
        </tr>
        <tr>
          <td class="label">Gender (ភេទ):</td>
          <td>{{gender}}</td>
        </tr>
        <tr>
          <td class="label">Date of Birth (ថ្ងៃកំណើត):</td>
          <td>{{date_of_birth}}</td>
        </tr>
        <tr>
          <td class="label">National ID (អត្តសញ្ញាណប័ណ្ណ):</td>
          <td>{{national_id}}</td>
        </tr>
        <tr>
          <td class="label">Position (តួនាទី):</td>
          <td>{{position}}</td>
        </tr>
        <tr>
          <td class="label">Department (ផ្នែក):</td>
          <td>{{department}}</td>
        </tr>
        <tr>
          <td class="label">Plant / Factory (រោងចក្រ):</td>
          <td>{{plant}}</td>
        </tr>
        <tr>
          <td class="label">Line (ខ្សែចង្វាក់):</td>
          <td>{{line}}</td>
        </tr>
        <tr>
          <td class="label">Join Date (ថ្ងៃចូលធ្វើការ):</td>
          <td>{{join_date}}</td>
        </tr>
        <tr>
          <td class="label">Issued Date (ថ្ងៃចេញប័ណ្ណ):</td>
          <td>{{issued_date}}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<table class="footer-sig">
  <tr>
    <td style="width: 50%;">Employee Signature / ហត្ថលេខាសាមីខ្លួន</td>
    <td style="width: 50%;">Authorized Signature &amp; Stamp / ហត្ថលេខា និងត្រាក្រុមហ៊ុន</td>
  </tr>
</table>
</body>
</html>`
}

func htmlLaborMinistryCertification() string {
	return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: "Arial", "Khmer OS", sans-serif; font-size: 10pt; color: #0f172a; margin: 0.8cm; line-height: 1.35; }
  .kingdom-header { text-align: center; margin-bottom: 12px; }
  .kingdom-title { font-size: 12pt; font-weight: bold; margin: 0; }
  .kingdom-motto { font-size: 11pt; font-style: italic; margin: 2px 0 6px 0; color: #334155; }
  .company-box { border-bottom: 1.5px solid #0f172a; padding-bottom: 8px; margin-bottom: 14px; font-size: 9pt; color: #334155; }
  .company-box p { margin: 2px 0; }
  .cert-title { text-align: center; margin: 14px 0 6px 0; }
  .cert-title h2 { font-size: 13pt; font-weight: bold; margin: 0; color: #0f172a; }
  .cert-title h3 { font-size: 10.5pt; font-weight: bold; margin: 2px 0; color: #2563eb; }
  .intro-p { font-size: 9.5pt; text-align: justify; margin: 6px 0; }
  .data-table { width: 100%; border-collapse: collapse; margin: 10px 0; }
  .data-table td { padding: 4px 8px; border: 1px solid #cbd5e1; font-size: 9.5pt; }
  .data-table td.col-lbl { width: 38%; font-weight: bold; background-color: #f8fafc; color: #1e293b; }
  .sig-table { width: 100%; margin-top: 25px; border-collapse: collapse; }
  .sig-table td { width: 50%; text-align: center; vertical-align: top; border: none; font-size: 9.5pt; }
  .sig-space { height: 60px; }
</style>
</head>
<body>
<div class="kingdom-header">
  <div class="kingdom-title">KINGDOM OF CAMBODIA / ព្រះរាជាណាចក្រកម្ពុជា</div>
  <div class="kingdom-motto">Nation Religion King / ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
  <div>*** 3 3 3 ***</div>
</div>

<div class="company-box">
  <p><b>Company / Enterprise:</b> {{company_legal_name}} ({{company_name_khmer}})</p>
  <p><b>Registration No (លេខចុះបញ្ជី):</b> {{company_registration_no}} &nbsp;|&nbsp; <b>TIN (លេខសារពើពន្ធ):</b> {{company_tin}}</p>
  <p><b>Nature of Enterprise (សកម្មភាពអាជីវកម្ម):</b> {{enterprise_nature}}</p>
  <p><b>Address (អាសយដ្ឋាន):</b> {{company_address}}</p>
  <p><b>Owner:</b> {{owner_name}} &nbsp;|&nbsp; <b>General Manager:</b> {{general_manager_name}} &nbsp;|&nbsp; <b>HR Manager:</b> {{hr_manager_name}}</p>
</div>

<div class="cert-title">
  <h2>CERTIFICATE OF EMPLOYMENT / លិខិតបញ្ជាក់ការងារ</h2>
  <h3>To: Ministry of Labour and Vocational Training (MOLVT) / ជូនចំពោះ៖ ក្រសួងការងារ និងបណ្តុះបណ្តាលវិជ្ជាជីវៈ</h3>
</div>

<p class="intro-p">This is to certify that the employee named below is currently employed at our enterprise with the following verified employment records:</p>
<p class="intro-p">យើងខ្ញុំសូមបញ្ជាក់ថានិយោជិតដែលមានរាយនាមខាងក្រោម ពិតជាកំពុងបម្រើការងារនៅក្នុងសហគ្រាសរបស់យើងខ្ញុំ ដោយមានព័ត៌មានលម្អិតដូចខាងក្រោម៖</p>

<table class="data-table">
  <tr>
    <td class="col-lbl">Employee Code (លេខកូដបុគ្គលិក):</td>
    <td><b>{{emp_code}}</b></td>
  </tr>
  <tr>
    <td class="col-lbl">Full Name (ឈ្មោះពេញ):</td>
    <td><b>{{full_name}}</b></td>
  </tr>
  <tr>
    <td class="col-lbl">Gender (ភេទ):</td>
    <td>{{gender}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Date of Birth (ថ្ងៃខែឆ្នាំកំណើត):</td>
    <td>{{date_of_birth}}</td>
  </tr>
  <tr>
    <td class="col-lbl">National ID (អត្តសញ្ញាណប័ណ្ណ):</td>
    <td>{{national_id}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Department (ផ្នែក):</td>
    <td>{{department}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Position (តួនាទី/មុខតំណែង):</td>
    <td>{{position}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Contract Type (ប្រភេទកិច្ចសន្យា):</td>
    <td>{{contract_type}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Commencement Date (ថ្ងៃចូលបម្រើការងារ):</td>
    <td>{{join_date}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Basic Monthly Wage (ប្រាក់ឈ្នួលគោលប្រចាំខែ):</td>
    <td><b>{{basic_wage_monthly}}</b></td>
  </tr>
</table>

<p class="intro-p">This certificate is issued upon the request of the employee for official administrative procedures and labor compliance under the Cambodian Labor Law.</p>
<p class="intro-p">Date / កាលបរិច្ឆេទ៖ <b>{{generated_date}}</b></p>

<table class="sig-table">
  <tr>
    <td>
      <b>Employee Signature / ហត្ថលេខាសាមីខ្លួន</b>
      <div class="sig-space"></div>
      <p>({{full_name}})</p>
    </td>
    <td>
      <b>Employer / HR Representative &amp; Stamp<br>ហត្ថលេខានិយោជក និងត្រាសហគ្រាស</b>
      <div class="sig-space"></div>
      <p>({{hr_manager_name}})</p>
    </td>
  </tr>
</table>
</body>
</html>`
}

func htmlNSSFForm() string {
	return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { font-family: "Arial", "Khmer OS", sans-serif; font-size: 9.5pt; color: #0f172a; margin: 0.8cm; line-height: 1.35; }
  .kingdom-header { text-align: center; margin-bottom: 10px; }
  .kingdom-title { font-size: 11.5pt; font-weight: bold; margin: 0; }
  .kingdom-motto { font-size: 10.5pt; font-style: italic; margin: 2px 0; color: #334155; }
  .form-title { text-align: center; margin: 10px 0; }
  .form-title h2 { font-size: 12.5pt; font-weight: bold; margin: 0; color: #0f172a; }
  .form-title h3 { font-size: 10.5pt; font-weight: bold; margin: 2px 0; color: #1d4ed8; }
  .sec-hdr { font-weight: bold; background-color: #e2e8f0; padding: 4px 8px; font-size: 9.5pt; margin-top: 10px; margin-bottom: 4px; border-left: 3px solid #1d4ed8; }
  .data-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .data-table td { padding: 4px 8px; border: 1px solid #cbd5e1; font-size: 9pt; }
  .data-table td.col-lbl { width: 38%; font-weight: bold; background-color: #f8fafc; color: #334155; }
  .intro-p { font-size: 9pt; text-align: justify; margin: 6px 0; }
  .sig-table { width: 100%; margin-top: 20px; border-collapse: collapse; }
  .sig-table td { width: 50%; text-align: center; vertical-align: top; border: none; font-size: 9pt; }
  .sig-space { height: 50px; }
</style>
</head>
<body>
<div class="kingdom-header">
  <div class="kingdom-title">KINGDOM OF CAMBODIA / ព្រះរាជាណាចក្រកម្ពុជា</div>
  <div class="kingdom-motto">Nation Religion King / ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
</div>

<div class="form-title">
  <h2>NATIONAL SOCIAL SECURITY FUND (NSSF) / បេឡាជាតិរបបសន្តិសុខសង្គម (ប.ស.ស.)</h2>
  <h3>EMPLOYEE SOCIAL SECURITY DECLARATION &amp; VERIFICATION FORM<br>ទម្រង់ប្រកាស និងផ្ទៀងផ្ទាត់ព័ត៌មានសមាជិក ប.ស.ស.</h3>
</div>

<div class="sec-hdr">SECTION 1: ENTERPRISE INFORMATION / ផ្នែកទី ១៖ ព័ត៌មានសហគ្រាស</div>
<table class="data-table">
  <tr>
    <td class="col-lbl">Enterprise Legal Name (ឈ្មោះសហគ្រាស):</td>
    <td><b>{{company_legal_name}}</b> ({{company_name_khmer}})</td>
  </tr>
  <tr>
    <td class="col-lbl">Registration No (លេខចុះបញ្ជី):</td>
    <td>{{company_registration_no}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Tax Identification No (TIN / លេខសារពើពន្ធ):</td>
    <td>{{company_tin}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Enterprise Address (អាសយដ្ឋាន):</td>
    <td>{{company_address}}</td>
  </tr>
  <tr>
    <td class="col-lbl">HR In-charge (តំណាងរដ្ឋបាល/ធនធានមនុស្ស):</td>
    <td>{{hr_manager_name}}</td>
  </tr>
</table>

<div class="sec-hdr">SECTION 2: EMPLOYEE MEMBER DETAILS / ផ្នែកទី ២៖ ព័ត៌មានលម្អិតសមាជិក</div>
<table class="data-table">
  <tr>
    <td class="col-lbl">Employee Code (លេខកូដបុគ្គលិក):</td>
    <td><b>{{emp_code}}</b></td>
  </tr>
  <tr>
    <td class="col-lbl">Full Name (ឈ្មោះពេញ):</td>
    <td><b>{{full_name}}</b></td>
  </tr>
  <tr>
    <td class="col-lbl">Gender (ភេទ):</td>
    <td>{{gender}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Date of Birth (ថ្ងៃខែឆ្នាំកំណើត):</td>
    <td>{{date_of_birth}}</td>
  </tr>
  <tr>
    <td class="col-lbl">National ID (អត្តសញ្ញាណប័ណ្ណ):</td>
    <td>{{national_id}}</td>
  </tr>
  <tr>
    <td class="col-lbl">NSSF Card No (លេខប័ណ្ណ ប.ស.ស.):</td>
    <td><b>{{nssf_no}}</b></td>
  </tr>
  <tr>
    <td class="col-lbl">Department (ផ្នែក):</td>
    <td>{{department}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Position (មុខតំណែង):</td>
    <td>{{position}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Commencement Date (ថ្ងៃចូលធ្វើការ):</td>
    <td>{{join_date}}</td>
  </tr>
  <tr>
    <td class="col-lbl">Basic Wage (ប្រាក់ឈ្នួលគោល):</td>
    <td><b>{{basic_wage_monthly}}</b></td>
  </tr>
</table>

<p class="intro-p">We hereby declare that the member information stated above is true, accurate, and complete in accordance with the National Social Security Fund laws of Cambodia.</p>
<p class="intro-p">Issued Date / កាលបរិច្ឆេទ៖ <b>{{issued_date}}</b></p>

<table class="sig-table">
  <tr>
    <td>
      <b>Member Signature / Thumbprint<br>ហត្ថលេខា ឬស្នាមមេដៃសាមីខ្លួន</b>
      <div class="sig-space"></div>
      <p>({{full_name}})</p>
    </td>
    <td>
      <b>Employer / HR Representative &amp; Seal<br>ហត្ថលេខានិយោជក និងត្រាសហគ្រាស</b>
      <div class="sig-space"></div>
      <p>({{hr_manager_name}})</p>
    </td>
  </tr>
</table>
</body>
</html>`
}
