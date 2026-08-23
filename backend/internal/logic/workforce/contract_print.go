package workforce

import (
	"bytes"
	"context"
	"fmt"
	"io"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/mailmerge"
	"github.com/factoryhrms/hrms-backend/utility/pdfconvert"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

// ContractPrint resolves one contract-history row to a document template via the employment
// contract type's explicitly-picked template_id (EmploymentContractPatch — the only way a CONTRACT
// template is associated with a contract type, see TemplateUploadReq's doc comment), merges that
// employee's real contract data into the template's {{token}} placeholders (utility/mailmerge),
// converts the result to PDF (utility/pdfconvert), and returns a short-lived presigned URL. Nothing
// is persisted: every print is generated fresh, so editing the source template or the contract
// data changes the next print.
//
// Only the DB reads run inside dbkit.Transaction (RLS needs a transaction-scoped
// app.current_tenant, dbkit/tx.go) — the slow subprocess/S3 work runs after it returns, same
// split templatesService.Upload already uses for its own storage.Upload/pdfconvert.ToPDF calls.
func (s *positionCompensationService) ContractPrint(ctx context.Context, req *v1.ContractPrintReq) (*v1.ContractPrintRes, error) {
	var templatePath string
	var fields map[string]string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return err
		}

		contractRow, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
			Where("id", req.ContractID).
			Where("employee_id", req.ID).
			One()
		if err != nil {
			return fmt.Errorf("contract print: load contract: %w", err)
		}
		if contractRow.IsEmpty() {
			return apierr.NotFound("contract not found")
		}

		employmentContractID := contractRow["employment_contract_id"].String()
		if employmentContractID == "" {
			return apierr.Validation("this contract record has no employment contract type set")
		}
		contractTypeRow, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", employmentContractID).One()
		if err != nil {
			return fmt.Errorf("contract print: load contract type: %w", err)
		}
		if contractTypeRow.IsEmpty() {
			return apierr.NotFound("employment contract type not found")
		}

		templateRow, err := resolveContractTemplate(ctx, contractTypeRow["template_id"].String())
		if err != nil {
			return err
		}

		employeeRow, err := dbkit.Model(ctx, "employees").Where("id", req.ID).One()
		if err != nil {
			return fmt.Errorf("contract print: load employee: %w", err)
		}
		if employeeRow.IsEmpty() {
			return apierr.NotFound("employee not found")
		}

		fields, err = buildContractMergeFields(ctx, employeeRow, contractRow, contractTypeRow)
		if err != nil {
			return err
		}
		templatePath = templateRow["path"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}

	reader, err := storage.Download(ctx, templatePath)
	if err != nil {
		return nil, fmt.Errorf("contract print: download template: %w", err)
	}
	defer reader.Close()
	raw, err := io.ReadAll(reader)
	if err != nil {
		return nil, fmt.Errorf("contract print: read template: %w", err)
	}

	mergedContent, merged, err := mailmerge.Merge(templatePath, raw, fields)
	if err != nil {
		return nil, fmt.Errorf("contract print: merge template: %w", err)
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, templatePath, mergedContent)
	if err != nil {
		return nil, apierr.Internal("contract print: pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/employees/%s/contracts/%s/print-%s.pdf", reqctx.TenantID(ctx), req.ID, req.ContractID, uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("contract print: upload merged pdf: %w", err)
	}
	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("contract print: presign merged pdf: %w", err)
	}

	return &v1.ContractPrintRes{URL: url, ExpiresInSeconds: 30, Merged: merged}, nil
}

// resolveContractTemplate uses only the employment contract type's explicitly-selected
// template_id (EmploymentContractPatch/Create) — a CONTRACT-type template is a standalone
// document not tied to any employment contract type at upload time (TemplateUploadReq's doc
// comment), so there is no other signal to fall back to. Printing 404s until an admin picks a
// template on the contract type setting.
func resolveContractTemplate(ctx context.Context, explicitTemplateID string) (gdb.Record, error) {
	if explicitTemplateID == "" {
		return nil, apierr.NotFound("no document template is selected for this employment contract type — pick one in the contract type's \"Print Template\" setting")
	}
	row, err := dbkit.Model(ctx, "tbl_template").Where("id", explicitTemplateID).Where("type", "CONTRACT").One()
	if err != nil {
		return nil, fmt.Errorf("contract print: load selected template: %w", err)
	}
	if row.IsEmpty() {
		return nil, apierr.NotFound("the template selected for this employment contract type no longer exists — pick another one in the contract type's \"Print Template\" setting")
	}
	return row, nil
}

// buildContractMergeFields assembles utility/mailmerge's placeholder token values — the same
// fields ContractHistoryTab.tsx's old JSX preview stub hardcoded (employee name/code, position,
// grade, wage), plus contract dates/number and the tenant's company name.
func buildContractMergeFields(ctx context.Context, employeeRow, contractRow, contractTypeRow gdb.Record) (map[string]string, error) {
	deptRef, err := lookupOneRefName(ctx, "departments", "name", "code", employeeRow["department_id"].String())
	if err != nil {
		return nil, err
	}
	lineRef, err := lookupOneRefName(ctx, "production_lines", "name", "code", employeeRow["line_id"].String())
	if err != nil {
		return nil, err
	}
	gradeRef, err := lookupOneRefName(ctx, "tbl_grade", "name", "", employeeRow["grade_id"].String())
	if err != nil {
		return nil, err
	}

	companyName, err := dbkit.Model(ctx, "tenants").Where("id", reqctx.TenantID(ctx)).Value("company_name")
	if err != nil {
		return nil, fmt.Errorf("contract print: load company name: %w", err)
	}

	position := deptRef
	if lineRef != "" {
		if position != "" {
			position += " — " + lineRef
		} else {
			position = lineRef
		}
	}

	contractTo := contractRow["contract_to"].String()
	if contractTo == "" {
		contractTo = "Indefinite"
	}

	contractID := contractRow["id"].String()
	shortID := contractID
	if len(shortID) > 8 {
		shortID = shortID[:8]
	}

	return map[string]string{
		"employee_name":   employeeRow["full_name"].String(),
		"employee_code":   employeeRow["emp_code"].String(),
		"position":        position,
		"department":      deptRef,
		"production_line": lineRef,
		"grade":           gradeRef,
		"contract_type":   contractTypeRow["name"].String(),
		"contract_no":     fmt.Sprintf("%s-%s", contractTypeRow["code"].String(), shortID),
		"contract_from":   contractRow["contract_from"].String(),
		"contract_to":     contractTo,
		"basic_wage":      fmt.Sprintf("%.2f %s", contractRow["basic_salary"].Float64(), employeeRow["currency"].String()),
		"company_name":    companyName.String(),
	}, nil
}

func lookupOneRefName(ctx context.Context, table, nameCol, codeCol, id string) (string, error) {
	if id == "" {
		return "", nil
	}
	refs, err := LookupRefs(ctx, table, nameCol, codeCol, []string{id})
	if err != nil {
		return "", err
	}
	if r, ok := refs[id]; ok {
		return r.Name, nil
	}
	return "", nil
}
