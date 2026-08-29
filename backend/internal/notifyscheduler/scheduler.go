// Package notifyscheduler runs daily plant-scoped "N days before" notification scans.
// Mirror internal/outboxrelay's ticker-poll shape — a standalone worker (hack/notify-scheduler).
package notifyscheduler

import (
	"context"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/notify"
)

const (
	sourceTypeEmployeeDocument = "employee_document"
	sourceTypeEmployeeContract = "employee_contract"
	defaultPollInterval        = 24 * time.Hour
)

type daysBeforeHandler struct {
	notificationType string
	sourceType       string
	title            string
	scan             func(ctx context.Context, plantID string, targetDate time.Time) (gdb.Result, error)
	detail           func(row gdb.Record) string
}

type Scheduler struct {
	pollInterval time.Duration
	handlers     map[string]daysBeforeHandler
}

func New() *Scheduler {
	s := &Scheduler{pollInterval: defaultPollInterval}
	s.handlers = map[string]daysBeforeHandler{
		consts.PlantNotificationDocumentExpiring: {
			notificationType: consts.PlantNotificationDocumentExpiring,
			sourceType:       sourceTypeEmployeeDocument,
			title:            "Document expiring soon",
			scan:             scanExpiringDocuments,
			detail: func(row gdb.Record) string {
				return fmt.Sprintf("%s expires on %s", row["doc_label"].String(), row["expiry_date"].String())
			},
		},
		consts.PlantNotificationProbationContractExpiring: contractExpiringHandler(
			consts.PlantNotificationProbationContractExpiring, "PROBATION", "Probation contract expiring soon"),
		consts.PlantNotificationFDCContractExpiring: contractExpiringHandler(
			consts.PlantNotificationFDCContractExpiring, "FDC", "FDC contract expiring soon"),
		consts.PlantNotificationUDCContractExpiring: contractExpiringHandler(
			consts.PlantNotificationUDCContractExpiring, "UDC", "UDC contract expiring soon"),
	}
	return s
}

func contractExpiringHandler(notificationType, contractCode, title string) daysBeforeHandler {
	return daysBeforeHandler{
		notificationType: notificationType,
		sourceType:       sourceTypeEmployeeContract,
		title:            title,
		scan: func(ctx context.Context, plantID string, targetDate time.Time) (gdb.Result, error) {
			return scanExpiringContracts(ctx, plantID, targetDate, contractCode)
		},
		detail: func(row gdb.Record) string {
			return fmt.Sprintf("%s (%s) contract ends on %s",
				row["full_name"].String(), row["emp_code"].String(), row["contract_to"].String())
		},
	}
}

func (s *Scheduler) Run(ctx context.Context) error {
	if err := s.runOnce(ctx); err != nil {
		g.Log().Errorf(ctx, "notifyscheduler: initial run failed: %v", err)
	}

	ticker := time.NewTicker(s.pollInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-ticker.C:
			if err := s.runOnce(ctx); err != nil {
				g.Log().Errorf(ctx, "notifyscheduler: run failed: %v", err)
			}
		}
	}
}

func (s *Scheduler) runOnce(ctx context.Context) error {
	tenantRows, err := g.DB().Model("tenants").Fields("id").All()
	if err != nil {
		return fmt.Errorf("notifyscheduler: list tenants: %w", err)
	}
	for _, t := range tenantRows {
		tenantID := t["id"].String()
		if err := s.runTenant(ctx, tenantID); err != nil {
			g.Log().Errorf(ctx, "notifyscheduler: tenant %s: %v", tenantID, err)
		}
	}
	return nil
}

func (s *Scheduler) runTenant(ctx context.Context, tenantID string) error {
	return dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		timingRows, err := dbkit.Model(ctx, "plant_notification_timing").
			Where("tenant_id", tenantID).
			Where("timing_mode", consts.PlantNotificationTimingDaysBefore).
			All()
		if err != nil {
			return fmt.Errorf("load days-before timing: %w", err)
		}
		if len(timingRows) == 0 {
			return nil
		}

		today := time.Now().UTC().Truncate(24 * time.Hour)

		for _, tr := range timingRows {
			notificationType := tr["notification_type"].String()
			handler, ok := s.handlers[notificationType]
			if !ok {
				continue
			}

			plantID := tr["plant_id"].String()
			if tr["days_before"].IsEmpty() {
				continue
			}
			daysBefore := tr["days_before"].Int()
			targetDate := today.AddDate(0, 0, daysBefore)

			rows, err := handler.scan(ctx, plantID, targetDate)
			if err != nil {
				return fmt.Errorf("scan %s for plant %s: %w", notificationType, plantID, err)
			}
			for _, row := range rows {
				sourceID := row["id"].String()
				already, err := dbkit.Model(ctx, "plant_notification_dedup").
					Where("source_type", handler.sourceType).
					Where("source_id", sourceID).
					Where("notification_type", notificationType).
					Where("days_before", daysBefore).
					Count()
				if err != nil {
					return fmt.Errorf("check dedup: %w", err)
				}
				if already > 0 {
					continue
				}

				employeeID := row["employee_id"].String()
				if err := notify.DispatchPlant(ctx, plantID, notificationType,
					handler.title, handler.detail(row), employeeID); err != nil {
					return err
				}

				_, err = dbkit.Model(ctx, "plant_notification_dedup").Data(g.Map{
					"id":                uuid.NewString(),
					"tenant_id":         tenantID,
					"plant_id":          plantID,
					"notification_type": notificationType,
					"source_type":       handler.sourceType,
					"source_id":         sourceID,
					"days_before":       daysBefore,
				}).Insert()
				if err != nil {
					return fmt.Errorf("insert dedup log: %w", err)
				}
			}
		}
		return nil
	})
}

func scanExpiringDocuments(ctx context.Context, plantID string, targetDate time.Time) (gdb.Result, error) {
	return dbkit.Model(ctx, "employee_documents ed").
		InnerJoin("employees e", "e.id = ed.employee_id").
		Where("ed.is_current", true).
		Where("e.is_archived", false).
		Where("e.plant_id", plantID).
		Where("ed.expiry_date", targetDate.Format("2006-01-02")).
		Where("ed.expiry_date IS NOT NULL").
		Fields("ed.id", "ed.employee_id", "ed.doc_type", "ed.doc_label", "ed.expiry_date").
		All()
}

func scanExpiringContracts(ctx context.Context, plantID string, targetDate time.Time, contractCode string) (gdb.Result, error) {
	return dbkit.Model(ctx, "tbl_employee_contract c").
		InnerJoin("employees e", "e.id = c.employee_id").
		InnerJoin("tbl_employment_contract tc", "tc.id = c.employment_contract_id").
		Where("c.status", "ACTIVE").
		WhereNotNull("c.contract_to").
		Where("c.contract_to", targetDate.Format("2006-01-02")).
		Where("e.is_archived", false).
		Where("e.plant_id", plantID).
		Where("tc.code", contractCode).
		Fields("c.id", "c.employee_id", "c.contract_to", "e.emp_code", "e.full_name").
		All()
}
