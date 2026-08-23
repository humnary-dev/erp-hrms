package workforce

import (
	"context"
	"fmt"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/apierr"
	"github.com/factoryhrms/hrms-backend/internal/audit"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type auditService struct{}

func init() {
	service.RegisterAudit(&auditService{})
}

// toAuditLogItems decrypts old_value/new_value for PII fields (audit.DecryptIfPII) — see
// internal/audit's doc comment on why the generic dbkit PII hook can't do this automatically for
// employee_audit_log the way it does for e.g. employees.national_id.
func toAuditLogItems(ctx context.Context, rows []map[string]any) ([]v1.AuditLogItem, error) {
	items := make([]v1.AuditLogItem, 0, len(rows))
	for _, row := range rows {
		fieldName := fmt.Sprint(row["field_name"])
		oldValue, err := audit.DecryptIfPII(ctx, fieldName, fmt.Sprint(row["old_value"]))
		if err != nil {
			return nil, fmt.Errorf("decrypt old_value: %w", err)
		}
		newValue, err := audit.DecryptIfPII(ctx, fieldName, fmt.Sprint(row["new_value"]))
		if err != nil {
			return nil, fmt.Errorf("decrypt new_value: %w", err)
		}
		items = append(items, v1.AuditLogItem{
			ID:           fmt.Sprint(row["id"]),
			EmployeeID:   fmt.Sprint(row["employee_id"]),
			Action:       fmt.Sprint(row["action"]),
			FieldName:    fieldName,
			OldValue:     oldValue,
			NewValue:     newValue,
			ChangedBy:    fmt.Sprint(row["changed_by"]),
			ChangedAt:    fmt.Sprint(row["changed_at"]),
			ChangeReason: fmt.Sprint(row["change_reason"]),
			IPAddress:    fmt.Sprint(row["ip_address"]),
			UserAgent:    fmt.Sprint(row["user_agent"]),
		})
	}
	return items, nil
}

func (s *auditService) EmployeeAuditLog(ctx context.Context, req *v1.EmployeeAuditLogReq) (*v1.EmployeeAuditLogRes, error) {
	lister := dbkit.NewLister(dbkit.ListParams{Page: req.Page, PageSize: req.PageSize}, dbkit.ListOptions{
		DefaultSort: "changed_at desc",
		MaxPageSize: 200,
	})

	var (
		total int
		rows  []map[string]any
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		if err := EnsureEmployeeVisible(ctx, req.ID); err != nil {
			return apierr.NotFound(err.Error())
		}
		base := dbkit.Model(ctx, "employee_audit_log").Where("employee_id", req.ID)
		cnt, err := lister.Count(base).Count()
		if err != nil {
			return err
		}
		total = cnt
		result, err := lister.List(base).OrderDesc("changed_at").All()
		if err != nil {
			return fmt.Errorf("employee audit log: %w", err)
		}
		for _, r := range result {
			rows = append(rows, r.Map())
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	items, err := toAuditLogItems(ctx, rows)
	if err != nil {
		return nil, err
	}
	return &v1.EmployeeAuditLogRes{Data: items, Page: v1.NewPageMeta(req.Page, orDefault(req.PageSize, 50), total)}, nil
}

func (s *auditService) GlobalAuditLog(ctx context.Context, req *v1.GlobalAuditLogReq) (*v1.GlobalAuditLogRes, error) {
	lister := dbkit.NewLister(dbkit.ListParams{Page: req.Page, PageSize: req.PageSize}, dbkit.ListOptions{
		DefaultSort: "changed_at desc",
		MaxPageSize: 200,
	})

	var (
		total int
		rows  []map[string]any
	)
	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		base := dbkit.Model(ctx, "employee_audit_log")
		if req.ChangedBy != "" {
			base = base.Where("changed_by", req.ChangedBy)
		}
		if req.Action != "" {
			base = base.Where("action", req.Action)
		}
		if req.FromDate != "" {
			base = base.Where("changed_at >= ?", req.FromDate)
		}
		if req.ToDate != "" {
			base = base.Where("changed_at <= ?", req.ToDate)
		}

		cnt, err := lister.Count(base).Count()
		if err != nil {
			return err
		}
		total = cnt
		result, err := lister.List(base).OrderDesc("changed_at").All()
		if err != nil {
			return fmt.Errorf("global audit log: %w", err)
		}
		for _, r := range result {
			rows = append(rows, r.Map())
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	items, err := toAuditLogItems(ctx, rows)
	if err != nil {
		return nil, err
	}
	return &v1.GlobalAuditLogRes{Data: items, Page: v1.NewPageMeta(req.Page, orDefault(req.PageSize, 50), total)}, nil
}
