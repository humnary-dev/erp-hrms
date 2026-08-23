// Package outboxrelay is the read side of the transactional outbox pattern: it drains
// outbox_events, publishes each row to NATS JetStream, and marks it delivered. At-least-once
// delivery — a crash between JetStream ack and marking published_at means that row gets republished
// on the next poll, so downstream consumers must be idempotent (§7, documented there rather than
// enforced here — that's each consumer's own concern).
//
// Draining is done per-tenant rather than with one cross-tenant query, deliberately: this process
// shares the same DB role and RLS policies as the rest of the app (docs/MULTI_TENANCY.md — the app
// never runs as the RLS-bypassing table-owner role), so "read every tenant's unpublished events" has
// to mean "loop over tenants, and for each one open a transaction with app.current_tenant set to
// it" rather than one query with no tenant boundary at all.
package outboxrelay

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/gogf/gf/v2/database/gdb"
	"github.com/gogf/gf/v2/frame/g"
	"github.com/nats-io/nats.go"
	"github.com/nats-io/nats.go/jetstream"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// Envelope is the versioned shape (Phase 5 todo) every event carries onto the message bus —
// event name, version, tenant, occurrence time, and payload — so downstream modules can evolve
// their consumers independently of this module's internal row shape.
type Envelope struct {
	EventName    string          `json:"event_name"`
	EventVersion int             `json:"event_version"`
	TenantID     string          `json:"tenant_id"`
	AggregateID  string          `json:"aggregate_id"`
	OccurredAt   time.Time       `json:"occurred_at"`
	Payload      json.RawMessage `json:"payload"`
}

type Relay struct {
	js           jetstream.JetStream
	subjectStem  string // e.g. "hrms-workforce-events" -> subjects "hrms-workforce-events.<EVENT_NAME>"
	batchSize    int
	pollInterval time.Duration
}

// New connects to natsURL, ensures the JetStream stream exists (idempotent — CreateOrUpdateStream),
// and returns a Relay ready for Run.
func New(ctx context.Context, natsURL, streamName string) (*Relay, error) {
	nc, err := nats.Connect(natsURL)
	if err != nil {
		return nil, fmt.Errorf("outboxrelay: connect to NATS: %w", err)
	}

	js, err := jetstream.New(nc)
	if err != nil {
		return nil, fmt.Errorf("outboxrelay: init jetstream: %w", err)
	}

	if _, err := js.CreateOrUpdateStream(ctx, jetstream.StreamConfig{
		Name:     streamName,
		Subjects: []string{streamName + ".>"},
	}); err != nil {
		return nil, fmt.Errorf("outboxrelay: ensure stream %s: %w", streamName, err)
	}

	return &Relay{
		js:           js,
		subjectStem:  streamName,
		batchSize:    100,
		pollInterval: 2 * time.Second,
	}, nil
}

// Run polls forever until ctx is cancelled.
func (r *Relay) Run(ctx context.Context) error {
	ticker := time.NewTicker(r.pollInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-ticker.C:
			if err := r.drainAllTenants(ctx); err != nil {
				g.Log().Errorf(ctx, "outboxrelay: drain cycle failed: %v", err)
			}
		}
	}
}

func (r *Relay) drainAllTenants(ctx context.Context) error {
	rows, err := g.DB().Model("tenants").Ctx(ctx).Where("is_active", true).Fields("id").All()
	if err != nil {
		return fmt.Errorf("outboxrelay: list tenants: %w", err)
	}
	for _, row := range rows {
		tenantID := row["id"].String()
		if err := r.drainTenant(ctx, tenantID); err != nil {
			g.Log().Errorf(ctx, "outboxrelay: drain tenant %s: %v", tenantID, err)
		}
	}
	return nil
}

func (r *Relay) drainTenant(ctx context.Context, tenantID string) error {
	return dbkit.TransactionAsRole(ctx, tenantID, func(ctx context.Context) error {
		rows, err := dbkit.Model(ctx, "outbox_events").
			WhereNull("published_at").
			OrderAsc("occurred_at").
			Limit(r.batchSize).
			LockUpdateSkipLocked().
			All()
		if err != nil {
			return fmt.Errorf("select unpublished: %w", err)
		}

		for _, row := range rows {
			if err := r.publishOne(ctx, row); err != nil {
				g.Log().Errorf(ctx, "outboxrelay: publish event %s (id=%s) failed: %v",
					row["event_name"].String(), row["id"].String(), err)
				r.recordFailure(ctx, row["id"].String(), err)
				continue
			}
			if _, err := dbkit.Model(ctx, "outbox_events").
				Data(g.Map{"published_at": gdb.Raw("now()")}).
				Where("id", row["id"].String()).
				Update(); err != nil {
				return fmt.Errorf("mark published id=%s: %w", row["id"].String(), err)
			}
		}
		return nil
	})
}

func (r *Relay) publishOne(ctx context.Context, row gdb.Record) error {
	envelope := Envelope{
		EventName:    row["event_name"].String(),
		EventVersion: row["event_version"].Int(),
		TenantID:     row["tenant_id"].String(),
		AggregateID:  row["aggregate_id"].String(),
		OccurredAt:   row["occurred_at"].Time(),
		Payload:      json.RawMessage(row["payload"].Bytes()),
	}
	body, err := json.Marshal(envelope)
	if err != nil {
		return fmt.Errorf("marshal envelope: %w", err)
	}

	subject := r.subjectStem + "." + envelope.EventName
	_, err = r.js.Publish(ctx, subject, body)
	if err != nil {
		return fmt.Errorf("jetstream publish to %s: %w", subject, err)
	}
	return nil
}

func (r *Relay) recordFailure(ctx context.Context, eventID string, publishErr error) {
	_, err := dbkit.Model(ctx, "outbox_events").
		Data(g.Map{
			"publish_attempts": gdb.Raw("publish_attempts + 1"),
			"last_error":       publishErr.Error(),
		}).
		Where("id", eventID).
		Update()
	if err != nil {
		g.Log().Errorf(ctx, "outboxrelay: record failure for id=%s: %v", eventID, err)
	}
}
