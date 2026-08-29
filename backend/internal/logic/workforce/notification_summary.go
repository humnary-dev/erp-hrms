package workforce

import (
	"context"
	"fmt"
	"net/url"
	"time"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

const terminationSummaryLookbackDays = 30

type plantNotificationTypeConfig struct {
	notificationType string
	daysBefore       int
	plantIDs         []string
}

func (s *notificationsService) NotificationSummary(ctx context.Context, req *v1.NotificationSummaryReq) (*v1.NotificationSummaryRes, error) {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return nil, dbkit.ErrNoTenant
	}
	userRole := reqctx.Role(ctx)
	if userRole == "" {
		return nil, fmt.Errorf("user context required")
	}

	res := &v1.NotificationSummaryRes{Items: make([]*v1.NotificationSummaryItem, 0)}

	err := dbkit.Transaction(ctx, func(ctx context.Context) error {
		configs, err := loadPlantNotificationConfigsForRole(ctx, userRole)
		if err != nil {
			return err
		}
		if len(configs) == 0 {
			return nil
		}

		today := time.Now().UTC().Truncate(24 * time.Hour)

		appendDaysBeforeSummary := func(
			notificationType, label, deepLinkPath string,
			countFn func(ctx context.Context, plantIDs []string, maxDaysBefore int) (int, int, error),
			extraQuery func(q url.Values, maxDays int),
		) error {
			cfg, ok := configs[notificationType]
			if !ok {
				return nil
			}
			count, maxDays, err := countFn(ctx, cfg.plantIDs, cfg.daysBefore)
			if err != nil {
				return err
			}
			if count <= 0 {
				return nil
			}
			q := url.Values{}
			if extraQuery != nil {
				extraQuery(q, maxDays)
			} else {
				to := today.AddDate(0, 0, maxDays)
				q.Set("expiry_from", today.Format("2006-01-02"))
				q.Set("expiry_to", to.Format("2006-01-02"))
			}
			res.Items = append(res.Items, &v1.NotificationSummaryItem{
				NotificationType: notificationType,
				Label:            label,
				Count:            count,
				DeepLinkPath:     deepLinkPath,
				DeepLinkQuery:    q.Encode(),
			})
			return nil
		}

		if err := appendDaysBeforeSummary(
			consts.PlantNotificationDocumentExpiring,
			"Document Expiring",
			"/workforce/documents",
			countDocumentExpiringForPlants,
			nil,
		); err != nil {
			return err
		}

		contractSummary := []struct {
			notificationType string
			label            string
			contractCode     string
		}{
			{consts.PlantNotificationProbationContractExpiring, "Probation Contract Expiring", "PROBATION"},
			{consts.PlantNotificationFDCContractExpiring, "FDC Contract Expiring", "FDC"},
			{consts.PlantNotificationUDCContractExpiring, "UDC Contract Expiring", "UDC"},
		}
		for _, cs := range contractSummary {
			code := cs.contractCode
			if err := appendDaysBeforeSummary(
				cs.notificationType,
				cs.label,
				"/workforce/contracts",
				func(ctx context.Context, plantIDs []string, maxDaysBefore int) (int, int, error) {
					return countContractExpiringForPlants(ctx, plantIDs, maxDaysBefore, code)
				},
				func(q url.Values, maxDays int) {
					q.Set("within_days", fmt.Sprintf("%d", maxDays))
					q.Set("contract_type_code", code)
				},
			); err != nil {
				return err
			}
		}

		appendImmediateSummary := func(
			notificationType, label, deepLinkPath string,
			countFn func(ctx context.Context, plantIDs []string, lookbackDays int) (int, error),
			buildQuery func(q url.Values, from time.Time, today time.Time),
		) error {
			cfg, ok := configs[notificationType]
			if !ok {
				return nil
			}
			count, err := countFn(ctx, cfg.plantIDs, terminationSummaryLookbackDays)
			if err != nil {
				return err
			}
			if count <= 0 {
				return nil
			}
			from := today.AddDate(0, 0, -terminationSummaryLookbackDays)
			q := url.Values{}
			if buildQuery != nil {
				buildQuery(q, from, today)
			}
			res.Items = append(res.Items, &v1.NotificationSummaryItem{
				NotificationType: notificationType,
				Label:            label,
				Count:            count,
				DeepLinkPath:     deepLinkPath,
				DeepLinkQuery:    q.Encode(),
			})
			return nil
		}

		if err := appendImmediateSummary(
			consts.PlantNotificationEmployeeTerminated,
			"Employee Terminated",
			"/workforce/terminations",
			countRecentTerminationsForPlants,
			func(q url.Values, from, today time.Time) {
				q.Set("period", "custom")
				q.Set("termination_from", from.Format("2006-01-02"))
				q.Set("termination_to", today.Format("2006-01-02"))
			},
		); err != nil {
			return err
		}

		if err := appendImmediateSummary(
			consts.PlantNotificationEmployeeCreated,
			"New Employee",
			"/workforce",
			countRecentEmployeesCreatedForPlants,
			func(q url.Values, from, today time.Time) {
				q.Set("join_date_from", from.Format("2006-01-02"))
				q.Set("join_date_to", today.Format("2006-01-02"))
			},
		); err != nil {
			return err
		}

		if err := appendImmediateSummary(
			consts.PlantNotificationEmployeeJoinDateChanged,
			"Join Date Changed",
			"/workforce",
			countRecentJoinDateChangesForPlants,
			nil,
		); err != nil {
			return err
		}

		if err := appendImmediateSummary(
			consts.PlantNotificationEmployeeTransferred,
			"Employee Transferred",
			"/workforce/transfers",
			countRecentTransfersForPlants,
			func(q url.Values, from, today time.Time) {
				q.Set("period", "custom")
				q.Set("transfer_from", from.Format("2006-01-02"))
				q.Set("transfer_to", today.Format("2006-01-02"))
			},
		); err != nil {
			return err
		}

		if err := appendImmediateSummary(
			consts.PlantNotificationPositionCompensationChanged,
			"Position & Compensation Changed",
			"/workforce",
			countRecentPositionCompChangesForPlants,
			nil,
		); err != nil {
			return err
		}

		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

func loadPlantNotificationConfigsForRole(ctx context.Context, userRole string) (map[string]plantNotificationTypeConfig, error) {
	tenantID := reqctx.TenantID(ctx)

	ruleRows, err := dbkit.Model(ctx, "plant_notification_rule_setting").
		Where("tenant_id", tenantID).
		Where("role", userRole).
		Where("is_active", true).
		Fields("plant_id", "notification_type").
		All()
	if err != nil {
		return nil, fmt.Errorf("load plant notification rules for role: %w", err)
	}
	if len(ruleRows) == 0 {
		return nil, nil
	}

	type key struct {
		plantID          string
		notificationType string
	}
	seen := make(map[key]struct{})
	plantIDsByType := make(map[string]map[string]struct{})

	for _, row := range ruleRows {
		nt := row["notification_type"].String()
		pid := row["plant_id"].String()
		k := key{plantID: pid, notificationType: nt}
		if _, ok := seen[k]; ok {
			continue
		}
		seen[k] = struct{}{}
		if plantIDsByType[nt] == nil {
			plantIDsByType[nt] = make(map[string]struct{})
		}
		plantIDsByType[nt][pid] = struct{}{}
	}

	out := make(map[string]plantNotificationTypeConfig)
	for nt, plantSet := range plantIDsByType {
		plantIDs := make([]string, 0, len(plantSet))
		for pid := range plantSet {
			plantIDs = append(plantIDs, pid)
		}

		daysBefore := consts.DefaultDaysBeforeForPlantNotification(nt)
		if consts.IsDaysBeforePlantNotification(nt) {
			timingRows, err := dbkit.Model(ctx, "plant_notification_timing").
				Where("tenant_id", tenantID).
				WhereIn("plant_id", plantIDs).
				Where("notification_type", nt).
				Fields("days_before").
				All()
			if err != nil {
				return nil, fmt.Errorf("load %s timing: %w", nt, err)
			}
			maxDays := 0
			for _, tr := range timingRows {
				if tr["days_before"].IsEmpty() {
					continue
				}
				d := tr["days_before"].Int()
				if d > maxDays {
					maxDays = d
				}
			}
			if maxDays > 0 {
				daysBefore = maxDays
			}
		}

		out[nt] = plantNotificationTypeConfig{
			notificationType: nt,
			daysBefore:       daysBefore,
			plantIDs:         plantIDs,
		}
	}
	return out, nil
}

func countDocumentExpiringForPlants(ctx context.Context, plantIDs []string, maxDaysBefore int) (int, int, error) {
	if len(plantIDs) == 0 {
		return 0, maxDaysBefore, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	to := today.AddDate(0, 0, maxDaysBefore)

	base := dbkit.Model(ctx, "employee_documents ed").
		InnerJoin("employees e", "e.id = ed.employee_id").
		Where("ed.is_current", true).
		Where("e.is_archived", false).
		WhereIn("e.plant_id", plantIDs).
		Where("ed.expiry_date IS NOT NULL").
		Where("ed.expiry_date >= ? AND ed.expiry_date <= ?", today.Format("2006-01-02"), to.Format("2006-01-02"))
	base = dbkit.ScopeEmployeeOwned(ctx, base, "ed.employee_id")

	count, err := base.Count()
	if err != nil {
		return 0, maxDaysBefore, fmt.Errorf("count expiring documents: %w", err)
	}
	return count, maxDaysBefore, nil
}

func countContractExpiringForPlants(ctx context.Context, plantIDs []string, maxDaysBefore int, contractCode string) (int, int, error) {
	if len(plantIDs) == 0 {
		return 0, maxDaysBefore, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	to := today.AddDate(0, 0, maxDaysBefore)

	base := dbkit.Model(ctx, "tbl_employee_contract c").
		InnerJoin("employees e", "e.id = c.employee_id").
		InnerJoin("tbl_employment_contract tc", "tc.id = c.employment_contract_id").
		Where("c.status", "ACTIVE").
		WhereNotNull("c.contract_to").
		Where("e.is_archived", false).
		WhereIn("e.plant_id", plantIDs).
		Where("tc.code", contractCode).
		Where("c.contract_to >= ? AND c.contract_to <= ?", today.Format("2006-01-02"), to.Format("2006-01-02"))
	base = dbkit.ScopeEmployeeOwned(ctx, base, "c.employee_id")

	count, err := base.Count()
	if err != nil {
		return 0, maxDaysBefore, fmt.Errorf("count expiring %s contracts: %w", contractCode, err)
	}
	return count, maxDaysBefore, nil
}

func countRecentTerminationsForPlants(ctx context.Context, plantIDs []string, lookbackDays int) (int, error) {
	if len(plantIDs) == 0 {
		return 0, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	from := today.AddDate(0, 0, -lookbackDays)

	base := dbkit.Model(ctx, "tbl_termination t").
		InnerJoin("employees e", "e.id = t.employee_id").
		Where("e.employee_status", "TERMINATED").
		WhereIn("e.plant_id", plantIDs).
		Where("t.termination_date >= ? AND t.termination_date <= ?", from.Format("2006-01-02"), today.Format("2006-01-02"))
	base = dbkit.ScopeEmployeeOwned(ctx, base, "t.employee_id")

	count, err := base.Count()
	if err != nil {
		return 0, fmt.Errorf("count recent terminations: %w", err)
	}
	return count, nil
}

func countRecentEmployeesCreatedForPlants(ctx context.Context, plantIDs []string, lookbackDays int) (int, error) {
	if len(plantIDs) == 0 {
		return 0, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	from := today.AddDate(0, 0, -lookbackDays)

	base := dbkit.Model(ctx, "employees").
		Where("is_archived", false).
		WhereIn("plant_id", plantIDs).
		Where("created_at >= ? AND created_at <= ?", from.Format("2006-01-02")+" 00:00:00", today.Format("2006-01-02")+" 23:59:59")
	base = dbkit.ScopeEmployees(ctx, base)

	count, err := base.Count()
	if err != nil {
		return 0, fmt.Errorf("count recent employees created: %w", err)
	}
	return count, nil
}

func countRecentJoinDateChangesForPlants(ctx context.Context, plantIDs []string, lookbackDays int) (int, error) {
	if len(plantIDs) == 0 {
		return 0, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	from := today.AddDate(0, 0, -lookbackDays)

	base := dbkit.Model(ctx, "employee_audit_log a").
		InnerJoin("employees e", "e.id = a.employee_id").
		Where("a.field_name", "join_date").
		WhereIn("e.plant_id", plantIDs).
		Where("a.changed_at >= ? AND a.changed_at <= ?", from.Format("2006-01-02")+" 00:00:00", today.Format("2006-01-02")+" 23:59:59")
	base = dbkit.ScopeEmployeeOwned(ctx, base, "a.employee_id")

	count, err := base.Count()
	if err != nil {
		return 0, fmt.Errorf("count recent join date changes: %w", err)
	}
	return count, nil
}

func countRecentTransfersForPlants(ctx context.Context, plantIDs []string, lookbackDays int) (int, error) {
	return countRecentPositionChangesForPlants(ctx, plantIDs, lookbackDays, ChangeReasonTransfer)
}

func countRecentPositionCompChangesForPlants(ctx context.Context, plantIDs []string, lookbackDays int) (int, error) {
	if len(plantIDs) == 0 {
		return 0, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	from := today.AddDate(0, 0, -lookbackDays)

	base := dbkit.Model(ctx, "position_history ph").
		InnerJoin("employees e", "e.id = ph.employee_id").
		WhereIn("e.plant_id", plantIDs).
		WhereNotIn("ph.change_reason", []string{ChangeReasonTransfer, "INITIAL_HIRE"}).
		Where("ph.valid_from >= ? AND ph.valid_from <= ?", from.Format("2006-01-02"), today.Format("2006-01-02"))
	base = dbkit.ScopeEmployeeOwned(ctx, base, "ph.employee_id")

	count, err := base.Count()
	if err != nil {
		return 0, fmt.Errorf("count recent position/comp changes: %w", err)
	}
	return count, nil
}

func countRecentPositionChangesForPlants(ctx context.Context, plantIDs []string, lookbackDays int, changeReason string) (int, error) {
	if len(plantIDs) == 0 {
		return 0, nil
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	from := today.AddDate(0, 0, -lookbackDays)

	base := dbkit.Model(ctx, "position_history ph").
		InnerJoin("employees e", "e.id = ph.employee_id").
		WhereIn("e.plant_id", plantIDs).
		Where("ph.change_reason", changeReason).
		Where("ph.valid_from >= ? AND ph.valid_from <= ?", from.Format("2006-01-02"), today.Format("2006-01-02"))
	base = dbkit.ScopeEmployeeOwned(ctx, base, "ph.employee_id")

	count, err := base.Count()
	if err != nil {
		return 0, fmt.Errorf("count recent %s position changes: %w", changeReason, err)
	}
	return count, nil
}
