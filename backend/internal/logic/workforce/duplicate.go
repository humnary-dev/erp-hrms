package workforce

import (
	"context"
	"fmt"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

// DuplicateCheckResult reports what CheckDuplicate found. NationalIDMatch is a hard block — the
// create request must be rejected outright, since national_id_hash is a deterministic SHA-256 of
// the plaintext ID and a match means it's certainly the same document number (§5.2). MobileMatch is
// a soft match: the caller warns and requires an acknowledgement flag on the request rather than
// rejecting, since two employees can legitimately share a phone number (e.g. a family member's
// phone used at hire time).
type DuplicateCheckResult struct {
	NationalIDMatch         bool
	NationalIDMatchEmployee string // employees.id of the conflicting record, if NationalIDMatch
	MobileMatch             bool
	MobileMatchEmployee     string
}

// CheckDuplicate looks up nationalID by its hash (indexed, exact, O(1)) and mobilePrimary by a
// decrypt-and-compare scan (§5.2 doesn't specify a hash column for phone numbers the way it does
// for national_id, and none exists in the schema — employees.mobile_primary has no
// mobile_primary_hash sibling — so an exact-match "soft" lookup here means pulling active
// employees' mobile_primary and comparing after dbkit's decrypt-on-select hook has already run.
// Fine at typical single-tenant HR headcounts; would need a hash column added if a tenant's
// headcount ever made the full scan a real cost).
func CheckDuplicate(ctx context.Context, nationalID, mobilePrimary string) (DuplicateCheckResult, error) {
	var result DuplicateCheckResult

	if nationalID != "" {
		hash := crypto.HashForLookup(nationalID)
		value, err := dbkit.Model(ctx, "employees").
			Where("national_id_hash", hash).
			Where("is_archived", false).
			Value("id")
		if err != nil {
			return result, fmt.Errorf("duplicate: national_id_hash lookup: %w", err)
		}
		if !value.IsEmpty() {
			result.NationalIDMatch = true
			result.NationalIDMatchEmployee = value.String()
		}
	}

	if mobilePrimary != "" {
		rows, err := dbkit.Model(ctx, "employees").
			Fields("id", "mobile_primary").
			Where("tenant_id", reqctx.TenantID(ctx)).
			Where("is_archived", false).
			All()
		if err != nil {
			return result, fmt.Errorf("duplicate: mobile_primary scan: %w", err)
		}
		for _, row := range rows {
			if row["mobile_primary"].String() == mobilePrimary {
				result.MobileMatch = true
				result.MobileMatchEmployee = row["id"].String()
				break
			}
		}
	}

	return result, nil
}
