package workforce

import (
	"bytes"
	"context"
	"fmt"
	"io"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/errors/gcode"
	"github.com/gogf/gf/v2/errors/gerror"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/internal/service"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

type templatesService struct{}

func init() {
	service.RegisterTemplates(&templatesService{})
}

func (s *templatesService) List(ctx context.Context, req *v1.TemplateListReq) (*v1.TemplateListRes, error) {
	var items []v1.TemplateListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		m := dbkit.Model(ctx, "tbl_template").Where("is_current", true)
		if req.Type != "" {
			m = m.Where("type", req.Type)
		}
		rows, err := m.OrderDesc("uploaded_at").All()
		if err != nil {
			return fmt.Errorf("list templates: %w", err)
		}
		items, err = mapTemplateListItems(ctx, rows)
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.TemplateListRes{Data: items}, nil
}

func mapTemplateListItems(ctx context.Context, rows gdb.Result) ([]v1.TemplateListItem, error) {
	items := make([]v1.TemplateListItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, v1.TemplateListItem{
			ID:                row["id"].String(),
			Name:              row["name"].String(),
			OtherName:         row["other_name"].String(),
			Type:              row["type"].String(),
			TerminationType:   row["termination_type"].String(),
			HasPdf:            row["pdf_path"].String() != "",
			OverriddenByAdmin: row["overridden_by_admin"].Bool(),
			UploadedAt:        row["uploaded_at"].String(),
			UpdatedAt:         row["updated_at"].String(),
		})
	}
	return items, nil
}

// validateSlotFields enforces that a TERMINATION_LETTER upload names which termination_type it's
// for — its supersede "slot" (see TemplateUploadReq's doc comment). A CONTRACT upload has no slot
// fields to validate: which employment contract type(s) use it is configured the other way around,
// via tbl_employment_contract.template_id.
func validateSlotFields(templateType, terminationType string) error {
	switch templateType {
	case "CONTRACT", "DISCIPLINARY", "CONTRACT_EVALUATION", "EMPLOYEE_LIST", "EMPLOYEE_ID_CARD", "LABOR_MINISTRY_CERTIFICATION", "NSSF_FORM", "POSITION_COMPENSATION_REPORT", "TRANSFER_REPORT", "TERMINATION_REPORT", "POSITION_COMPENSATION_EXPORT", "TRANSFER_EXPORT", "TERMINATION_EXPORT", "DISCIPLINARY_BOARD_REPORT", "DISCIPLINARY_BOARD_EXPORT", "EMPLOYEE_UNION_REPORT", "EMPLOYEE_UNION_EXPORT", "EMPLOYEE_DOCUMENT_REPORT", "EMPLOYEE_DOCUMENT_EXPORT", "EMPLOYEE_CONTRACT_REPORT", "EMPLOYEE_CONTRACT_EXPORT", "TRAINING_REPORT":
		if terminationType != "" {
			return apierr.Validation("termination_type must be empty when type=" + templateType)
		}
	case "TERMINATION_LETTER":
		if terminationType == "" {
			return apierr.Validation("termination_type is required when type=TERMINATION_LETTER")
		}
	}
	return nil
}

// templateTypeSkipsUploadPdfConversion returns true for template types whose source file is not a
// printable document at upload time (Excel list exports and HTML board-report templates).
func templateTypeSkipsUploadPdfConversion(templateType string) bool {
	switch templateType {
	case "EMPLOYEE_LIST", "POSITION_COMPENSATION_REPORT", "TRANSFER_REPORT", "TERMINATION_REPORT", "POSITION_COMPENSATION_EXPORT", "TRANSFER_EXPORT", "TERMINATION_EXPORT", "DISCIPLINARY_BOARD_REPORT", "DISCIPLINARY_BOARD_EXPORT", "EMPLOYEE_UNION_REPORT", "EMPLOYEE_UNION_EXPORT", "EMPLOYEE_DOCUMENT_REPORT", "EMPLOYEE_DOCUMENT_EXPORT", "EMPLOYEE_CONTRACT_REPORT", "EMPLOYEE_CONTRACT_EXPORT", "TRAINING_REPORT":
		return true
	default:
		return false
	}
}

func (s *templatesService) Upload(ctx context.Context, req *v1.TemplateUploadReq) (*v1.TemplateUploadRes, error) {
	if err := validateSlotFields(req.Type, req.TerminationType); err != nil {
		return nil, err
	}

	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()
	content, err := io.ReadAll(file)
	if err != nil {
		return nil, apierr.Validation("could not read uploaded file: " + err.Error())
	}

	tenantID := reqctx.TenantID(ctx)
	objectKey := fmt.Sprintf("tenants/%s/templates/%s-%s", tenantID, uuid.NewString(), req.File.Filename)
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(content), int64(len(content)), req.File.Header.Get("Content-Type")); err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}

	var pdfKey string
	if !templateTypeSkipsUploadPdfConversion(req.Type) {
		pdfKey = convertAndStorePdf(ctx, tenantID, req.File.Filename, content)
	}

	id, err := insertTemplateRow(ctx, tenantID, req.Name, req.OtherName, req.Type, req.TerminationType, objectKey, pdfKey, req.File.Header.Get("Content-Type"), reqctx.UserID(ctx), false)
	if err != nil {
		return nil, err
	}
	return &v1.TemplateUploadRes{ID: id}, nil
}

// convertAndStorePdf converts content to PDF and uploads it, returning the resulting object key —
// or "" if conversion fails. A broken/unconvertible upload isn't fatal to the upload itself (the
// original file is still stored and downloadable); it just means TemplatePdfReq will 404 until a
// working file is uploaded. Logged, not returned as an error, so one tenant's misconfigured
// LibreOffice environment or malformed file can't block the underlying document from being saved.
func convertAndStorePdf(ctx context.Context, tenantID, filename string, content []byte) string {
	pdfBytes, err := pdfconvert.ToPDF(ctx, filename, content)
	if err != nil {
		g.Log().Warningf(ctx, "templates: pdf conversion failed for %s: %v", filename, err)
		return ""
	}
	pdfKey := fmt.Sprintf("tenants/%s/templates/%s.pdf", tenantID, uuid.NewString())
	if _, err := storage.Upload(ctx, pdfKey, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		g.Log().Warningf(ctx, "templates: pdf upload failed for %s: %v", filename, err)
		return ""
	}
	return pdfKey
}

// insertTemplateRow inserts a new template row. Runs its own dbkit.Transaction (tenant-scoped via
// whatever ctx already carries, or via TransactionAsRole for the admin-override caller — see
// AdminOverride below).
//
// A TERMINATION_LETTER upload occupies a (type, termination_type) "slot" and supersedes the prior
// current row for that slot (is_current=false on the old row) — mirroring employee_documents'
// doc_type renewal (documents_service.go); termination letters have no settings screen to pick a
// specific template from, so "whichever is current" is all Contract History's Print action has to
// go on for them. A CONTRACT upload has no slot at all (see TemplateUploadReq's doc comment) — it's
// always a new, independent, permanently is_current row. Which one a given employment contract
// type's Print action uses is decided entirely by tbl_employment_contract.template_id
// (EmploymentContractPatchReq), so there's nothing here to carry forward for CONTRACT uploads.
func insertTemplateRow(ctx context.Context, tenantID, name, otherName, templateType, terminationType, path, pdfPath, mimeType, uploadedBy string, overriddenByAdmin bool) (string, error) {
	var id string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if templateType == "TERMINATION_LETTER" || templateType == "DISCIPLINARY" || templateType == "CONTRACT_EVALUATION" || templateType == "EMPLOYEE_LIST" || templateType == "EMPLOYEE_ID_CARD" || templateType == "LABOR_MINISTRY_CERTIFICATION" || templateType == "NSSF_FORM" || templateType == "POSITION_COMPENSATION_REPORT" || templateType == "TRANSFER_REPORT" || templateType == "TERMINATION_REPORT" || templateType == "POSITION_COMPENSATION_EXPORT" || templateType == "TRANSFER_EXPORT" || templateType == "TERMINATION_EXPORT" || templateType == "DISCIPLINARY_BOARD_REPORT" || templateType == "DISCIPLINARY_BOARD_EXPORT" || templateType == "EMPLOYEE_UNION_REPORT" || templateType == "EMPLOYEE_UNION_EXPORT" || templateType == "EMPLOYEE_DOCUMENT_REPORT" || templateType == "EMPLOYEE_DOCUMENT_EXPORT" || templateType == "EMPLOYEE_CONTRACT_REPORT" || templateType == "EMPLOYEE_CONTRACT_EXPORT" || templateType == "TRAINING_REPORT" {
			q := dbkit.Model(ctx, "tbl_template").
				Where("type", templateType).
				Where("is_current", true)
			if templateType == "TERMINATION_LETTER" {
				q = q.Where("termination_type", terminationType)
			}
			if _, err := q.Data(g.Map{"is_current": false}).Update(); err != nil {
				return fmt.Errorf("supersede previous template: %w", err)
			}
		}

		id = uuid.NewString()
		insertData := g.Map{
			"id":                  id,
			"tenant_id":           tenantID,
			"name":                name,
			"other_name":          nullableString(otherName),
			"type":                templateType,
			"termination_type":    nullableString(terminationType),
			"path":                path,
			"pdf_path":            nullableString(pdfPath),
			"mime_type":           nullableString(mimeType),
			"is_current":          true,
			"overridden_by_admin": overriddenByAdmin,
			"uploaded_by":         uploadedBy,
		}
		if _, err := dbkit.Model(ctx, "tbl_template").Data(insertData).Insert(); err != nil {
			return fmt.Errorf("insert template: %w", err)
		}
		return nil
	})
	if err != nil {
		return "", err
	}
	return id, nil
}

func (s *templatesService) Patch(ctx context.Context, req *v1.TemplatePatchReq) (*v1.TemplatePatchRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_template").Where("id", req.ID).One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return apierr.NotFound("template not found")
		}
		patch := g.Map{}
		if req.Name != nil {
			patch["name"] = *req.Name
		}
		if req.OtherName != nil {
			patch["other_name"] = *req.OtherName
		}
		if len(patch) == 0 {
			return apierr.Validation("no fields to update")
		}
		_, err = dbkit.Model(ctx, "tbl_template").Where("id", req.ID).Data(patch).Update()
		return err
	})
	if err != nil {
		return nil, err
	}
	return &v1.TemplatePatchRes{ID: req.ID}, nil
}

// ReplaceFile replaces an existing template's file content in place — same row, same id, no
// supersede/new-row semantics (contrast insertTemplateRow, which Upload/AdminOverride both use to
// create a new row every time). This is how a tenant fixes/updates a template's content in place;
// TemplateUploadReq (a brand-new row) is how they create a genuinely new version to keep alongside
// the old one.
func (s *templatesService) ReplaceFile(ctx context.Context, req *v1.TemplateReplaceFileReq) (*v1.TemplateReplaceFileRes, error) {
	tenantID := reqctx.TenantID(ctx)

	row, err := dbkit.Model(ctx, "tbl_template").Where("id", req.ID).One()
	if err != nil {
		return nil, err
	}
	if row.IsEmpty() {
		return nil, apierr.NotFound("template not found")
	}

	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()
	content, err := io.ReadAll(file)
	if err != nil {
		return nil, apierr.Validation("could not read uploaded file: " + err.Error())
	}

	objectKey := fmt.Sprintf("tenants/%s/templates/%s-%s", tenantID, uuid.NewString(), req.File.Filename)
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(content), int64(len(content)), req.File.Header.Get("Content-Type")); err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}
	var pdfKey string
	if !templateTypeSkipsUploadPdfConversion(row["type"].String()) {
		pdfKey = convertAndStorePdf(ctx, tenantID, req.File.Filename, content)
	}

	patch := g.Map{
		"path":       objectKey,
		"pdf_path":   nullableString(pdfKey),
		"mime_type":  nullableString(req.File.Header.Get("Content-Type")),
		"updated_at": nowSQL(),
	}
	if req.Name != "" {
		patch["name"] = req.Name
	}
	if req.OtherName != "" {
		patch["other_name"] = req.OtherName
	}

	if err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.Model(ctx, "tbl_template").Where("id", req.ID).Data(patch).Update()
		return err
	}); err != nil {
		return nil, fmt.Errorf("replace template file: %w", err)
	}
	return &v1.TemplateReplaceFileRes{ID: req.ID}, nil
}

// Delete hard-deletes a template row — blocked if any employment contract type still pins it via
// tbl_employment_contract.template_id (mirrors EmploymentContractDelete's dependency-check pattern,
// position_compensation_contracts.go).
func (s *templatesService) Delete(ctx context.Context, req *v1.TemplateDeleteReq) (*v1.TemplateDeleteRes, error) {
	tenantID := reqctx.TenantID(ctx)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		pinCount, err := dbkit.Model(ctx, "tbl_employment_contract").
			Where("template_id", req.ID).
			Where("tenant_id", tenantID).
			Count()
		if err != nil {
			return err
		}
		if pinCount > 0 {
			return gerror.NewCode(gcode.CodeBusinessValidationFailed, fmt.Sprintf("cannot delete template: %d employment contract type(s) reference it as their Print Template", pinCount))
		}

		res, err := dbkit.Model(ctx, "tbl_template").
			Where("id", req.ID).
			Where("tenant_id", tenantID).
			Delete()
		if err != nil {
			return fmt.Errorf("delete template: %w", err)
		}
		affected, err := res.RowsAffected()
		if err != nil {
			return err
		}
		if affected == 0 {
			return apierr.NotFound("template not found")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.TemplateDeleteRes{ID: req.ID}, nil
}

func (s *templatesService) Download(ctx context.Context, req *v1.TemplateDownloadReq) (*v1.TemplateDownloadRes, error) {
	var objectKey string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		value, err := dbkit.Model(ctx, "tbl_template").Where("id", req.ID).Value("path")
		if err != nil {
			return err
		}
		if value.IsEmpty() {
			return apierr.NotFound("template not found")
		}
		objectKey = value.String()
		return nil
	})
	if err != nil {
		return nil, err
	}
	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("presign failed: " + err.Error())
	}
	return &v1.TemplateDownloadRes{URL: url, ExpiresIn: 30}, nil
}

func (s *templatesService) Pdf(ctx context.Context, req *v1.TemplatePdfReq) (*v1.TemplatePdfRes, error) {
	var objectKey string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		row, err := dbkit.Model(ctx, "tbl_template").Where("id", req.ID).One()
		if err != nil {
			return err
		}
		if row.IsEmpty() {
			return apierr.NotFound("template not found")
		}
		objectKey = row["pdf_path"].String()
		if objectKey == "" {
			return apierr.Conflict("this template has no converted PDF yet — re-upload it (conversion runs at upload time)")
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("presign failed: " + err.Error())
	}
	return &v1.TemplatePdfRes{URL: url, ExpiresIn: 30}, nil
}

// AdminList fans out across every active tenant (Open Design Question 1's chosen approach — this
// codebase has no BYPASSRLS cross-tenant role today, but does have this exact proven pattern from
// RunRetentionPurge/BackfillEmployeeContractHistory) rather than a single cross-tenant query.
func (s *templatesService) AdminList(ctx context.Context, req *v1.AdminTemplateListReq) (*v1.AdminTemplateListRes, error) {
	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Where("is_active", true).Fields("id", "company_name").All()
	if err != nil {
		return nil, fmt.Errorf("admin list templates: list tenants: %w", err)
	}

	var items []v1.AdminTemplateListItem
	for _, tRow := range tenantRows {
		tenantID := tRow["id"].String()
		tenantName := tRow["company_name"].String()

		err := dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
			ctx = reqctx.WithTenantID(ctx, tenantID) // loadStageSetting-style dependency: LookupRefs below needs this too
			m := dbkit.Model(ctx, "tbl_template").Where("is_current", true)
			if req.Type != "" {
				m = m.Where("type", req.Type)
			}
			rows, err := m.OrderDesc("uploaded_at").All()
			if err != nil {
				return fmt.Errorf("list templates for tenant %s: %w", tenantID, err)
			}
			mapped, err := mapTemplateListItems(ctx, rows)
			if err != nil {
				return err
			}
			for _, item := range mapped {
				items = append(items, v1.AdminTemplateListItem{TemplateListItem: item, TenantID: tenantID, TenantName: tenantName})
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	return &v1.AdminTemplateListRes{Data: items}, nil
}

// AdminOverride replaces a specific tenant's current template for its slot. The target row's
// tenant isn't known upfront (the caller is a SYSTEM_ADMIN acting outside any single tenant's
// scope), so this looks it up the same way AdminList assembles its cross-tenant view: a per-tenant
// scan via TransactionAsRole until the row is found. Acceptable cost for a low-frequency admin
// action against a small, low-cardinality table — see Open Design Question 1's tradeoff note.
func (s *templatesService) AdminOverride(ctx context.Context, req *v1.AdminTemplateOverrideReq) (*v1.AdminTemplateOverrideRes, error) {
	tenantRows, err := g.DB().Model("tenants").Ctx(ctx).Where("is_active", true).Fields("id").All()
	if err != nil {
		return nil, fmt.Errorf("admin override: list tenants: %w", err)
	}

	var (
		found                                             bool
		tenantID, name, otherName, templateType, termType string
	)
	for _, tRow := range tenantRows {
		candidateTenantID := tRow["id"].String()
		err := dbkit.TransactionAsRole(ctx, candidateTenantID, func(ctx context.Context) error {
			row, err := dbkit.Model(ctx, "tbl_template").Where("id", req.ID).One()
			if err != nil || row.IsEmpty() {
				return nil // not in this tenant — keep scanning, not an error
			}
			found = true
			tenantID = candidateTenantID
			name = row["name"].String()
			otherName = row["other_name"].String()
			templateType = row["type"].String()
			termType = row["termination_type"].String()
			return nil
		})
		if err != nil {
			return nil, err
		}
		if found {
			break
		}
	}
	if !found {
		return nil, apierr.NotFound("template not found")
	}

	if req.Name != "" {
		name = req.Name
	}
	if req.OtherName != "" {
		otherName = req.OtherName
	}

	file, err := req.File.Open()
	if err != nil {
		return nil, apierr.Validation("could not open uploaded file: " + err.Error())
	}
	defer file.Close()
	content, err := io.ReadAll(file)
	if err != nil {
		return nil, apierr.Validation("could not read uploaded file: " + err.Error())
	}

	objectKey := fmt.Sprintf("tenants/%s/templates/%s-%s", tenantID, uuid.NewString(), req.File.Filename)
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(content), int64(len(content)), req.File.Header.Get("Content-Type")); err != nil {
		return nil, apierr.Internal("upload failed: " + err.Error())
	}
	var pdfKey string
	if !templateTypeSkipsUploadPdfConversion(templateType) {
		pdfKey = convertAndStorePdf(ctx, tenantID, req.File.Filename, content)
	}

	var newID string
	err = dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		ctx = reqctx.WithTenantID(ctx, tenantID)
		id, err := insertTemplateRow(ctx, tenantID, name, otherName, templateType, termType, objectKey, pdfKey, req.File.Header.Get("Content-Type"), reqctx.UserID(ctx), true)
		if err != nil {
			return err
		}
		newID = id
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.AdminTemplateOverrideRes{ID: newID}, nil
}
