package notify

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// DispatchPlant resolves plant_notification_rule_setting for (tenant, plant, notificationType)
// and inserts tbl_notification rows for every active user holding a routed role. Must be called
// inside dbkit.Transaction. No-op if no active rules or no recipients.
func DispatchPlant(ctx context.Context, plantID, notificationType, title, detail, aggregateID string) error {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return dbkit.ErrNoTenant
	}
	if plantID == "" {
		return nil
	}

	rules, err := dbkit.Model(ctx, "plant_notification_rule_setting").
		Where("tenant_id", tenantID).
		Where("plant_id", plantID).
		Where("notification_type", notificationType).
		Where("is_active", true).
		Fields("role").
		All()
	if err != nil {
		return fmt.Errorf("notify: load plant rules for %s/%s: %w", plantID, notificationType, err)
	}
	if len(rules) == 0 {
		return nil
	}

	roles := make([]string, 0, len(rules))
	for _, r := range rules {
		roles = append(roles, r["role"].String())
	}

	recipients, err := dbkit.Model(ctx, "users").
		Where("tenant_id", tenantID).
		WhereIn("role", roles).
		Where("is_active", true).
		Fields("id").
		All()
	if err != nil {
		return fmt.Errorf("notify: resolve plant recipients for %s/%s: %w", plantID, notificationType, err)
	}
	if len(recipients) == 0 {
		return nil
	}

	body := resolveBody(ctx, detail, aggregateID)
	actorUserID := nullableString(reqctx.UserID(ctx))
	aggregateIDValue := nullableString(aggregateID)
	eventName := notificationType

	for _, u := range recipients {
		_, err := dbkit.Model(ctx, "tbl_notification").Data(g.Map{
			"id":                uuid.NewString(),
			"tenant_id":         tenantID,
			"recipient_user_id": u["id"].String(),
			"event_name":        eventName,
			"title":             title,
			"body":              body,
			"aggregate_id":      aggregateIDValue,
			"actor_user_id":     actorUserID,
		}).Insert()
		if err != nil {
			return fmt.Errorf("notify: insert plant notification for %s/%s: %w", plantID, notificationType, err)
		}
	}
	return nil
}
