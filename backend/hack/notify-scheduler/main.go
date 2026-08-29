// Command notify-scheduler is the standalone worker that scans for plant-scoped "N days before"
// notification triggers (document expiry) and dispatches in-app notifications. Run alongside the
// API server: `go run ./hack/notify-scheduler`.
package main

import (
	"context"
	"os/signal"
	"syscall"

	"github.com/gogf/gf/v2/frame/g"

	"github.com/factoryhrms/hrms-backend/internal/boot"
	"github.com/factoryhrms/hrms-backend/internal/notifyscheduler"
)

func main() {
	boot.InitConfig()
	boot.InitInfra(context.Background())

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	sched := notifyscheduler.New()
	g.Log().Info(ctx, "notify-scheduler: starting daily document-expiry scan")
	if err := sched.Run(ctx); err != nil && err != context.Canceled {
		g.Log().Fatalf(ctx, "notify-scheduler: %v", err)
	}
}
