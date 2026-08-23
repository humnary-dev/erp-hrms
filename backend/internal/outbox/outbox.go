// Package outbox implements the write side of the transactional outbox pattern (Phase 2 todo,
// "Outbound event publisher" — https://microservices.io/patterns/data/transactional-outbox.html):
// Publish writes an outbox_events row in the *same* DB transaction as the business write it
// describes, so EMPLOYEE_CREATED/EMPLOYEE_TERMINATED/etc. can never be lost to a crash between
// commit and a message-bus publish that never happened. The read side — draining outbox_events and
// actually publishing to NATS — is internal/outboxrelay, a separate process/worker, deliberately:
// mixing "commit the business write" and "call out to a message bus" in one code path is exactly
// what the outbox pattern exists to avoid.
package outbox

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
)

// EventVersion is the current envelope version (§5 Phase 5 todo: "versioned event envelope"). Bump
// this — and give downstream consumers a migration path — before changing any published payload
// shape in a way that isn't purely additive.
const EventVersion = 1

// Publish records eventName about aggregateID (almost always employees.id) with the given payload.
// Must be called from inside an already-open dbkit.Transaction — it does not open one itself, since
// the whole point is that this insert shares the caller's transaction and therefore its commit.
func Publish(ctx context.Context, eventName, aggregateID string, payload any) error {
	tenantID := reqctx.TenantID(ctx)
	if tenantID == "" {
		return dbkit.ErrNoTenant
	}

	payloadJSON, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("outbox: marshal payload for %s: %w", eventName, err)
	}

	_, err = dbkit.Model(ctx, "outbox_events").Data(g.Map{
		"tenant_id":     tenantID,
		"event_name":    eventName,
		"event_version": EventVersion,
		"aggregate_id":  aggregateID,
		"payload":       string(payloadJSON),
	}).Insert()
	if err != nil {
		return fmt.Errorf("outbox: insert outbox_events for %s: %w", eventName, err)
	}
	return nil
}
