package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

const pseudonymizedPlaceholder = "[ERASED]"

// erasedEmployeeFields lists the employees columns Erase pseudonymizes, in the order they're
// audited. photo_url/address_line1/2/mobile_secondary/emergency_contact_* are cleared to NULL
// rather than a placeholder string since nothing downstream needs a non-empty value for them the
// way national_id/mobile_primary have NOT NULL constraints.
var erasedEmployeeFields = []string{
	"national_id", "mobile_primary", "mobile_secondary",
	"emergency_contact_name", "emergency_contact_mobile",
	"address_line1", "address_line2", "photo_url",
}

// Erase implements §8's PII right-to-erasure: pseudonymize PII fields on the employees row (and
// its PII-bearing dependents — bank account numbers, family phone numbers), while retaining the
// employment record shell itself for legal hold, and writes its own audit trail of exactly what
// was erased and when. Does not delete the employees row, tbl_termination, position_history, or
// any other non-PII history — those stay intact as the legal/business record.
func Erase(ctx context.Context, employeeID, reason string) error {
	if reason == "" {
		return fmt.Errorf("pii erasure: a documented reason is required")
	}

	existing, err := dbkit.Model(ctx, "employees").Where("id", employeeID).One()
	if err != nil {
		return fmt.Errorf("pii erasure: load employee: %w", err)
	}
	if existing.IsEmpty() {
		return fmt.Errorf("pii erasure: employee %s not found", employeeID)
	}

	// national_id_hash is NOT NULL UNIQUE — it can't simply be cleared, and leaving it as the hash
	// of the real (now-erased) national_id would still let anyone with the original document
	// number re-identify this record via CheckDuplicate. Replace it with the hash of a random
	// UUID: unique (satisfies the constraint), unlinkable to the real value, and never itself PII.
	unlinkableHash := crypto.HashForLookup(uuid.NewString())

	if _, err := dbkit.Model(ctx, "employees").Where("id", employeeID).Data(g.Map{
		"national_id":              pseudonymizedPlaceholder,
		"national_id_hash":         unlinkableHash,
		"mobile_primary":           pseudonymizedPlaceholder,
		"mobile_secondary":         nil,
		"emergency_contact_name":   nil,
		"emergency_contact_mobile": nil,
		"address_line1":            nil,
		"address_line2":            nil,
		"photo_url":                nil,
		"pii_purged_at":            nowSQL(),
		"updated_by":               reqctx.UserID(ctx),
	}).Update(); err != nil {
		return fmt.Errorf("pii erasure: update employees row: %w", err)
	}

	if _, err := dbkit.Model(ctx, "employee_bank_accounts").
		Where("employee_id", employeeID).
		Data(g.Map{"account_no": pseudonymizedPlaceholder}).
		Update(); err != nil {
		return fmt.Errorf("pii erasure: update bank accounts: %w", err)
	}

	if _, err := dbkit.Model(ctx, "tbl_employee_family").
		Where("employee_id", employeeID).
		Data(g.Map{"telephone": nil}).
		Update(); err != nil {
		return fmt.Errorf("pii erasure: update family telephone numbers: %w", err)
	}

	for _, field := range erasedEmployeeFields {
		oldValue := existing[field].String()
		if err := audit.LogFieldChange(ctx, employeeID, consts.AuditActionPIIErasure, field,
			oldValue, pseudonymizedPlaceholder, reason); err != nil {
			return err
		}
	}

	return nil
}

// PIIErase is the §4/§8 HTTP-layer entry point for `DELETE /employees/:id/pii`: opens the
// tenant-scoped transaction Erase itself expects to already be inside, then delegates to it.
func (s *employeeRegistryService) PIIErase(ctx context.Context, req *v1.EmployeePIIEraseReq) (*v1.EmployeePIIEraseRes, error) {
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := Erase(ctx, req.ID, req.Reason); err != nil {
			return apierr.Validation(err.Error())
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.EmployeePIIEraseRes{ID: req.ID, Status: "ERASED"}, nil
}
