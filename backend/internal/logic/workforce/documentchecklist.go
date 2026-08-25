package workforce

import (
	"context"
	"fmt"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// RequiredDocsByContractCode maps tbl_employment_contract.code — which replaced the old
// employee_type enum (docs/DECISIONS.md §3) — to the employee_documents.doc_type values §5.6's
// document checklist requires for that contract type. §5.6's own matrix is keyed by
// PERMANENT/CONTRACT/TEMP/APPRENTICE, not the exact tbl_employment_contract seed codes
// docs/DECISIONS.md §1 defined (PERMANENT/PROBATION/FDC/TEMP/APPRENTICE/AGENCY) — reconciled here
// by treating FDC ("fixed-duration contract") as §5.6's "CONTRACT" row, the closest semantic match;
// PROBATION and AGENCY have no row in §5.6 at all, so they intentionally have no entry below
// (ValidateDocumentChecklist treats an unmapped code as "nothing required," not an error).
// "Optional"/"No" cells in §5.6 are both simply absent from a code's required list here — this
// service only ever reports what's missing among what's *required*.
var RequiredDocsByContractCode = map[string][]string{
	"PERMANENT":  {"ID_PROOF", "ADDRESS_PROOF", "EDUCATION", "MEDICAL_FIT", "BANK_PROOF", "RELIEVING_LETTER"},
	"FDC":        {"ID_PROOF", "ADDRESS_PROOF", "MEDICAL_FIT", "BANK_PROOF"},
	"TEMP":       {"ID_PROOF", "MEDICAL_FIT", "AGENCY_AGREEMENT"},
	"APPRENTICE": {"ID_PROOF", "ADDRESS_PROOF", "EDUCATION", "MEDICAL_FIT", "BANK_PROOF"},
}

type DocumentChecklistResult struct {
	ContractCode string
	Required     []string
	Missing      []string
}

// ValidateDocumentChecklist re-derives the required-doc matrix from employment_contract_id (§5.6,
// docs/DECISIONS.md §3) rather than the retired employee_type column, and reports which of that
// contract type's required doc_types this employee is missing an is_current document for.
func ValidateDocumentChecklist(ctx context.Context, employeeID string) (DocumentChecklistResult, error) {
	var result DocumentChecklistResult

	contractID, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Value("employment_contract_id")
	if err != nil {
		return result, fmt.Errorf("document checklist: read employment_contract_id: %w", err)
	}
	if contractID.IsEmpty() {
		return result, fmt.Errorf("document checklist: employee %s has no employment_contract_id set", employeeID)
	}

	code, err := dbkit.Model(ctx, "tbl_employment_contract").Where("id", contractID.String()).Value("code")
	if err != nil {
		return result, fmt.Errorf("document checklist: read contract code: %w", err)
	}
	result.ContractCode = code.String()

	required, ok := RequiredDocsByContractCode[result.ContractCode]
	if !ok {
		return result, nil
	}
	result.Required = required

	rows, err := dbkit.Model(ctx, "employee_documents").
		Fields("doc_type").
		Where("employee_id", employeeID).
		Where("is_current", true).
		All()
	if err != nil {
		return result, fmt.Errorf("document checklist: load current documents: %w", err)
	}

	have := make(map[string]bool, len(rows))
	for _, row := range rows {
		dt := row["doc_type"].String()
		have[dt] = true
		if dt == "NATIONAL_ID" || dt == "PASSPORT" || dt == "DRIVER_LICENSE" {
			have["ID_PROOF"] = true
		}
		if dt == "MEDICAL_CHECK" || dt == "HEALTH_CLEARANCE" {
			have["MEDICAL_FIT"] = true
		}
	}

	for _, docType := range required {
		if !have[docType] {
			result.Missing = append(result.Missing, docType)
		}
	}
	return result, nil
}
