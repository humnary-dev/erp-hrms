package workforce

import (
	"bytes"
	"context"
	"fmt"
	"io"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/os/gtime"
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

// generateContractPdfForContract resolves template, merges contract data, converts to PDF via
// LibreOffice headless subprocess, and persists the generated PDF attachment against the contract row.
func generateContractPdfForContract(ctx context.Context, employeeID, contractID string) ([]byte, bool, string, error) {
	var templatePath string
	var fields map[string]string

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, employeeID); err != nil {
			return err
		}

		contractRow, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
			Where("id", contractID).
			Where("employee_id", employeeID).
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

		employeeRow, err := dbkit.Model(ctx, "employees").Where("id", employeeID).One()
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
		return nil, false, "", err
	}

	reader, err := storage.Download(ctx, templatePath)
	if err != nil {
		return nil, false, "", fmt.Errorf("contract print: download template: %w", err)
	}
	defer reader.Close()
	raw, err := io.ReadAll(reader)
	if err != nil {
		return nil, false, "", fmt.Errorf("contract print: read template: %w", err)
	}

	mergedContent, merged, err := mailmerge.Merge(templatePath, raw, fields)
	if err != nil {
		return nil, false, "", fmt.Errorf("contract print: merge template: %w", err)
	}

	pdfBytes, err := pdfconvert.ToPDF(ctx, templatePath, mergedContent)
	if err != nil {
		return nil, false, "", apierr.Internal("contract print: pdf conversion failed: " + err.Error())
	}

	key := fmt.Sprintf("tenants/%s/employees/%s/contracts/%s/print-%s.pdf", reqctx.TenantID(ctx), employeeID, contractID, uuid.NewString())
	uploadResult, err := storage.Upload(ctx, key, bytes.NewReader(pdfBytes), int64(len(pdfBytes)), "application/pdf")
	if err != nil {
		return nil, false, "", fmt.Errorf("contract print: upload merged pdf: %w", err)
	}

	// Persist the attachment against this contract row so Contract History can re-serve it as the
	// contract's preview. Mirrors documentsService.Upload's supersede intent.
	if err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		_, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
			Where("id", contractID).
			Where("employee_id", employeeID).
			Data(g.Map{
				"report_file_url":     key,
				"report_file_hash":    uploadResult.FileHash,
				"report_generated_at": gtime.Now(),
				"report_generated_by": reqctx.UserID(ctx),
			}).Update()
		if err != nil {
			return err
		}
		return audit.LogRecordAction(ctx, employeeID, consts.AuditActionPIIAccess, "employment contract report generated")
	}); err != nil {
		return nil, false, "", fmt.Errorf("contract print: persist report attachment: %w", err)
	}

	return pdfBytes, merged, key, nil
}

// ContractPrint resolves one contract-history row to a document template via the employment
// contract type's explicitly-picked template_id (EmploymentContractPatch — the only way a CONTRACT
// template is associated with a contract type, see TemplateUploadReq's doc comment), merges that
// employee's real contract data into the template's {{token}} placeholders (utility/mailmerge),
// converts the result to PDF (utility/pdfconvert), and returns a short-lived presigned URL.
//
// The generated report is persisted against the contract row (report_file_url/hash/generated_at/by
// on tbl_employee_contract) so it shows up as that contract's preview in Contract History. When a
// report is already attached and req.Regenerate is false, the stored file is re-served from storage
// (a presigned URL, no mailmerge/PDF conversion) — fast repeat previews. Regenerate=true forces a
// fresh generate + overwrite (the Actions dropdown's "Last Contract Report" uses this so the report
// always reflects current data).
func (s *positionCompensationService) ContractPrint(ctx context.Context, req *v1.ContractPrintReq) (*v1.ContractPrintRes, error) {
	var storedReportKey string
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

		storedReportKey = contractRow["report_file_url"].String()
		return nil
	})
	if err != nil {
		return nil, err
	}

	// Serve the stored attachment: presign the existing object key, no generation work.
	if !req.Regenerate && storedReportKey != "" {
		url, err := storage.PresignedDownloadURL(ctx, storedReportKey)
		if err != nil {
			return nil, fmt.Errorf("contract print: presign stored report: %w", err)
		}
		return &v1.ContractPrintRes{URL: url, ExpiresInSeconds: 30, Stored: true}, nil
	}

	_, merged, key, err := generateContractPdfForContract(ctx, req.ID, req.ContractID)
	if err != nil {
		return nil, err
	}

	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("contract print: presign merged pdf: %w", err)
	}

	return &v1.ContractPrintRes{URL: url, ExpiresInSeconds: 30, Merged: merged, Stored: false}, nil
}

// ContractsPrintMerged generates a single merged PDF containing the latest contract for each
// specified employee. If an employee has multiple contracts, the latest one is used. If an
// employee has no contracts, they are skipped gracefully and reported in SkippedCount.
func (s *positionCompensationService) ContractsPrintMerged(ctx context.Context, req *v1.ContractsPrintMergedReq) (*v1.ContractsPrintMergedRes, error) {
	if len(req.EmployeeIDs) == 0 {
		return nil, apierr.Validation("employee_ids is required")
	}

	var allPdfBytes [][]byte
	var skippedCount int

	for _, empID := range req.EmployeeIDs {
		var latestContractID, storedReportKey string
		err := dbkit.Transaction(ctx, func(ctx context.Context) error {
			if err := EnsureEmployeeVisible(ctx, empID); err != nil {
				return err
			}
			contractRow, err := dbkit.ScopeEmployeeOwned(ctx, dbkit.Model(ctx, "tbl_employee_contract"), "employee_id").
				Where("employee_id", empID).
				Order("contract_from DESC, id DESC").
				One()
			if err != nil {
				return err
			}
			if contractRow.IsEmpty() {
				return nil // no contract
			}
			latestContractID = contractRow["id"].String()
			storedReportKey = contractRow["report_file_url"].String()
			return nil
		})
		if err != nil || latestContractID == "" {
			skippedCount++
			continue
		}

		// Reuse an already-generated PDF (e.g. pre-generated by ContractBatchRenew) instead of
		// re-running mail-merge + LibreOffice conversion for every contract on every merge request —
		// this is what keeps a large batch merge fast instead of timing out.
		var pdfBytes []byte
		if storedReportKey != "" {
			pdfBytes, err = downloadStoredReport(ctx, storedReportKey)
			if err != nil {
				g.Log().Warningf(ctx, "contracts print merged: stored report unreadable for contract %s, regenerating: %v",
					latestContractID, err)
				pdfBytes = nil
			}
		}
		if pdfBytes == nil {
			pdfBytes, _, _, err = generateContractPdfForContract(ctx, empID, latestContractID)
			if err != nil {
				skippedCount++
				continue
			}
		}
		allPdfBytes = append(allPdfBytes, pdfBytes)
	}

	if len(allPdfBytes) == 0 {
		return nil, apierr.NotFound("none of the selected employees have valid employment contract records with configured templates")
	}

	mergedBytes, err := pdfconvert.MergePDFs(allPdfBytes)
	if err != nil {
		return nil, fmt.Errorf("contract print merged: %w", err)
	}

	key := fmt.Sprintf("tenants/%s/reports/contracts-merged-%s.pdf", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, key, bytes.NewReader(mergedBytes), int64(len(mergedBytes)), "application/pdf"); err != nil {
		return nil, fmt.Errorf("contract print merged: upload pdf: %w", err)
	}

	url, err := storage.PresignedDownloadURL(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("contract print merged: presign pdf: %w", err)
	}

	return &v1.ContractsPrintMergedRes{
		URL:              url,
		ExpiresInSeconds: 30,
		TotalEmployees:   len(req.EmployeeIDs),
		MergedEmployees:  len(allPdfBytes),
		SkippedCount:     skippedCount,
	}, nil
}

// downloadStoredReport fetches an already-generated contract PDF from storage by its object key.
func downloadStoredReport(ctx context.Context, key string) ([]byte, error) {
	reader, err := storage.Download(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("download stored report: %w", err)
	}
	defer reader.Close()
	return io.ReadAll(reader)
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
