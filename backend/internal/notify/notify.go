// Package notify implements the in-app notification center's write side — resolving
// notification_rule_setting (which role(s) should hear about which event, tenant-editable) into
// concrete tbl_notification rows for every currently-active user holding a routed role. See
// todos/Notification_Center_Role_Routing_backend_frontend.md for the design.
//
// Unlike internal/outbox (which publishes to NATS for other services to consume), this writes
// directly into the same database, in the same transaction as the business event — there is no
// cross-service boundary to cross for an in-app notification, so there's no need for a relay.
package notify

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/google/uuid"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// Dispatch resolves notification_rule_setting for (tenant, eventName) to concrete recipients and
// inserts one tbl_notification row per recipient. Must be called from inside an already-open
// dbkit.Transaction (same contract as outbox.Publish) — a partial failure must not create the
// business row without notifying, or vice versa. A no-op (not an error) if the tenant has no active
// rule for eventName, or if every routed role currently has zero active users.
//
// aggregateID is almost always employees.id, matching outbox.Publish's convention. When it resolves
// to a real employee, Dispatch prefixes the notification body with that employee's code and name,
// so call sites only need to pass the event-specific detail (e.g. "Written warning issued"), not
// re-plumb employee identity through just for this.
func Dispatch(ctx context.Context, eventName, title, detail, aggregateID string) error {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return dbkit.ErrNoTenant
	}

	rules, err := dbkit.Model(ctx, "notification_rule_setting").
		Where("tenant_id", tenantID).
		Where("event_name", eventName).
		Where("is_active", true).
		Fields("role").
		All()
	if err != nil {
		return fmt.Errorf("notify: load rules for %s: %w", eventName, err)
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
		return fmt.Errorf("notify: resolve recipients for %s: %w", eventName, err)
	}
	if len(recipients) == 0 {
		return nil
	}

	body := resolveBody(ctx, detail, aggregateID)
	actorUserID := nullableString(reqctx.UserID(ctx))
	aggregateIDValue := nullableString(aggregateID)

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
			return fmt.Errorf("notify: insert notification for %s: %w", eventName, err)
		}
	}
	return nil
}

// resolveBody best-effort-prefixes detail with the aggregate's employee code + name. Falls back to
// detail alone if aggregateID is empty, isn't an employee, or the lookup fails — a notify failure
// mode here must never block the business transaction it's riding along with.
func resolveBody(ctx context.Context, detail, aggregateID string) string {
	if aggregateID == "" {
		return detail
	}
	emp, err := dbkit.Model(ctx, "employees").Where("id", aggregateID).Fields("emp_code", "full_name").One()
	if err != nil || emp.IsEmpty() {
		return detail
	}
	label := emp["emp_code"].String()
	if name := emp["full_name"].String(); name != "" {
		label = label + " " + name
	}
	if detail == "" {
		return label
	}
	return label + " — " + detail
}

func nullableString(s string) any {
	if s == "" {
		return nil
	}
	return s
}
