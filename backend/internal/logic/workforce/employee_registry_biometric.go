package workforce

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// BiometricConsentDocType is the Document Vault doc_type §8's "employee consent obtained before
// biometric enrollment (signed form in Document Vault)" requires to exist — current and verified —
// before BiometricEnroll will set employees.biometric_enrolled. Deliberately not part of
// RequiredDocsByContractCode (documentchecklist.go): that matrix gates §5.6's per-contract-type
// document completeness, an unrelated concept from this one-time consent-before-enrollment gate.
const BiometricConsentDocType = "BIOMETRIC_CONSENT"

// BiometricEnroll implements §8's consent-before-enrollment requirement: refuses to set
// biometric_enrolled unless a current, HR-verified BIOMETRIC_CONSENT document already exists for
// this employee, then records the method/timestamp and audits the enrollment. Only the
// enrolled/method/enrolled_at flags ever get written here — the actual biometric template is
// captured and stored by the separate biometric service §8 requires (never this module's DB).
func (s *employeeRegistryService) BiometricEnroll(ctx context.Context, req *v1.BiometricEnrollmentReq) (*v1.BiometricEnrollmentRes, error) {
	var enrolledAt string
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureNotTerminated(ctx, req.ID); err != nil {
			return apierr.Conflict(err.Error())
		}

		consent, err := dbkit.Model(ctx, "employee_documents").
			Where("employee_id", req.ID).
			Where("doc_type", BiometricConsentDocType).
			Where("is_current", true).
			Where("is_verified", true).
			One()
		if err != nil {
			return fmt.Errorf("biometric enroll: check consent: %w", err)
		}
		if consent.IsEmpty() {
			return apierr.Validation("biometric enrollment requires a current, verified " +
				BiometricConsentDocType + " document in the Document Vault")
		}

		if _, err := dbkit.Model(ctx, "employees").Where("id", req.ID).Data(g.Map{
			"biometric_enrolled":    true,
			"biometric_method":      req.BiometricMethod,
			"biometric_enrolled_at": nowSQL(),
			"updated_by":            reqctx.UserID(ctx),
		}).Update(); err != nil {
			return fmt.Errorf("biometric enroll: update employee: %w", err)
		}

		row, err := dbkit.Model(ctx, "employees").Where("id", req.ID).Value("biometric_enrolled_at")
		if err != nil {
			return fmt.Errorf("biometric enroll: reload enrolled_at: %w", err)
		}
		enrolledAt = row.String()

		return audit.LogRecordAction(ctx, req.ID, consts.AuditActionBiometricEnroll,
			"enrolled via "+req.BiometricMethod+", consent doc "+consent["id"].String())
	})
	if err != nil {
		return nil, err
	}
	return &v1.BiometricEnrollmentRes{
		ID: req.ID, BiometricEnrolled: true, BiometricMethod: req.BiometricMethod, BiometricEnrolledAt: enrolledAt,
	}, nil
}

// BiometricDeviceList is the Core-Shared Master "Biometric Hardware Devices" catalog — the gate
// terminals/scanners themselves (tbl_biometric_device), not an employee's enrollment status against
// them (that's BiometricEnroll above).
func (s *employeeRegistryService) BiometricDeviceList(ctx context.Context, req *v1.BiometricDeviceListReq) (*v1.BiometricDeviceListRes, error) {
	var items []v1.BiometricDeviceListItem
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "tbl_biometric_device").All()
		if err != nil {
			return fmt.Errorf("biometric device list: %w", err)
		}
		plantIDs := make([]string, 0, len(rows))
		for _, row := range rows {
			plantIDs = append(plantIDs, row["plant_id"].String())
		}
		plants, err := LookupRefs(ctx, "plants", "name", "code", plantIDs)
		if err != nil {
			return err
		}
		for _, row := range rows {
			items = append(items, v1.BiometricDeviceListItem{
				ID:         row["id"].String(),
				Name:       row["name"].String(),
				IPAddress:  row["ip_address"].String(),
				DeviceType: row["device_type"].String(),
				Plant:      refOptional(plants, row["plant_id"].String()),
				Status:     row["status"].String(),
			})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &v1.BiometricDeviceListRes{Data: items}, nil
}
