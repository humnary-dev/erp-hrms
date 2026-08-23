// Package system is the HTTP controller layer for operational endpoints — thin adapters onto
// service.System(), no business logic lives here.
package system

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/system"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type ControllerV1 struct{}

func NewV1() *ControllerV1 {
	return &ControllerV1{}
}

func (c *ControllerV1) Healthz(ctx context.Context, req *v1.HealthzReq) (res *v1.HealthzRes, err error) {
	return service.System().Healthz(ctx, req)
}
