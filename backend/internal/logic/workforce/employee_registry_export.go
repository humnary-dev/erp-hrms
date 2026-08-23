package workforce

import (
	"bytes"
	"context"
	"encoding/csv"
	"fmt"

	"github.com/google/uuid"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/storage"
)

var employeeExportColumns = []string{
	"emp_code", "badge_no", "full_name", "employee_status", "join_date",
	"department", "plant", "line", "shift", "grade", "employment_contract",
}

// Export implements §8's "bulk export requires HR_ADMIN role + reason code entry + is logged as a
// data access event". consts.RoutePermissions restricts the route itself to HR_ADMIN; this function
// enforces the reason code and writes one AuditActionDataExport row per exported employee (rather
// than a single tenant-wide row) because employee_audit_log.employee_id is NOT NULL — which also
// means the export is, correctly, indistinguishable in the audit trail from any other bulk PII
// access: every employee whose record left the system via this path has a row showing exactly that.
// The CSV itself never touches the response body directly — like every other document in this
// module, it's written to the same encrypted object store and handed back as a 30-second presigned
// URL (utility/storage.MaxPresignExpiry), not proxied through the API process.
func (s *employeeRegistryService) Export(ctx context.Context, req *v1.EmployeeExportReq) (*v1.EmployeeExportRes, error) {
	if req.ReasonCode == "" {
		return nil, apierr.Validation("reason_code is required for bulk export")
	}

	var (
		csvBytes []byte
		rowCount int
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := dbkit.Model(ctx, "employees").Where("is_archived", false)
		base = dbkit.ScopeEmployees(ctx, base)
		if req.PlantID != "" {
			base = base.Where("plant_id", req.PlantID)
		}
		if req.DepartmentID != "" {
			base = base.Where("department_id", req.DepartmentID)
		}
		if req.EmployeeStatus != "" {
			base = base.Where("employee_status", req.EmployeeStatus)
		}

		rows, err := base.OrderAsc("emp_code").All()
		if err != nil {
			return fmt.Errorf("export employees: query: %w", err)
		}
		items, err := mapEmployeeListItems(ctx, rows)
		if err != nil {
			return err
		}
		rowCount = len(items)

		buf := &bytes.Buffer{}
		w := csv.NewWriter(buf)
		if err := w.Write(employeeExportColumns); err != nil {
			return fmt.Errorf("export employees: write header: %w", err)
		}
		for _, item := range items {
			if err := w.Write([]string{
				item.EmpCode, item.BadgeNo, item.FullName, item.EmployeeStatus, item.JoinDate,
				refName(item.Department), refName(item.Plant), refName(item.Line),
				refName(item.Shift), refName(item.Grade), refName(item.EmploymentContract),
			}); err != nil {
				return fmt.Errorf("export employees: write row: %w", err)
			}
			if err := audit.LogRecordAction(ctx, item.ID, consts.AuditActionDataExport,
				"bulk export, reason: "+req.ReasonCode); err != nil {
				return err
			}
		}
		w.Flush()
		if err := w.Error(); err != nil {
			return fmt.Errorf("export employees: flush csv: %w", err)
		}
		csvBytes = buf.Bytes()
		return nil
	})
	if err != nil {
		return nil, err
	}

	objectKey := fmt.Sprintf("tenants/%s/exports/%s-employees.csv", reqctx.TenantID(ctx), uuid.NewString())
	if _, err := storage.Upload(ctx, objectKey, bytes.NewReader(csvBytes), int64(len(csvBytes)), "text/csv"); err != nil {
		return nil, apierr.Internal("export upload failed: " + err.Error())
	}
	url, err := storage.PresignedDownloadURL(ctx, objectKey)
	if err != nil {
		return nil, apierr.Internal("export presign failed: " + err.Error())
	}

	return &v1.EmployeeExportRes{URL: url, ExpiresIn: 30, RowCount: rowCount}, nil
}

func refName(ref *v1.RefBrief) string {
	if ref == nil {
		return ""
	}
	return ref.Name
}
