// Package auth is the HTTP controller layer for login/refresh/logout — thin adapters onto
// service.Auth(), no business logic lives here (same pattern as internal/controller/system).
package auth

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/auth"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type ControllerV1 struct{}

func NewV1() *ControllerV1 {
	return &ControllerV1{}
}

func (c *ControllerV1) ResolveOrgs(ctx context.Context, req *v1.ResolveOrgsReq) (res *v1.ResolveOrgsRes, err error) {
	return service.Auth().ResolveOrgs(ctx, req)
}

func (c *ControllerV1) Login(ctx context.Context, req *v1.LoginReq) (res *v1.LoginRes, err error) {
	return service.Auth().Login(ctx, req)
}

func (c *ControllerV1) Refresh(ctx context.Context, req *v1.RefreshReq) (res *v1.RefreshRes, err error) {
	return service.Auth().Refresh(ctx, req)
}

func (c *ControllerV1) Logout(ctx context.Context, req *v1.LogoutReq) (res *v1.LogoutRes, err error) {
	return service.Auth().Logout(ctx, req)
}
