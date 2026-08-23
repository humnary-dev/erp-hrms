// Command outbox-relay is the standalone worker that drains manifest/sql/migrations/000021's
// outbox_events table and publishes to NATS JetStream (internal/outboxrelay). Run alongside the API
// server, not as part of it — a crash/restart of the relay must never take request handling down
// with it, and vice versa. `go run ./hack/outbox-relay`.
package main

import (
	"context"
	"os/signal"
	"syscall"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/internal/outboxrelay"
)

func main() {
	boot.InitConfig()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	natsURL := g.Cfg().MustGet(ctx, "messageBus.url").String()
	stream := g.Cfg().MustGet(ctx, "messageBus.stream").String()

	relay, err := outboxrelay.New(ctx, natsURL, stream)
	if err != nil {
		g.Log().Fatalf(ctx, "outbox-relay: init: %v", err)
	}

	g.Log().Infof(ctx, "outbox-relay: draining outbox_events onto stream %q", stream)
	if err := relay.Run(ctx); err != nil && err != context.Canceled {
		g.Log().Fatalf(ctx, "outbox-relay: %v", err)
	}
}
