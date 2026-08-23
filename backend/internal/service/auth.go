package service

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/auth"
)

// IAuth is the service-layer interface for login/refresh/logout. internal/logic/auth provides the
// implementation and registers itself via RegisterAuth from an init(), same pattern as
// ISystem/System().
type IAuth interface {
	ResolveOrgs(ctx context.Context, req *v1.ResolveOrgsReq) (res *v1.ResolveOrgsRes, err error)
	Login(ctx context.Context, req *v1.LoginReq) (res *v1.LoginRes, err error)
	Refresh(ctx context.Context, req *v1.RefreshReq) (res *v1.RefreshRes, err error)
	Logout(ctx context.Context, req *v1.LogoutReq) (res *v1.LogoutRes, err error)
}

var localAuth IAuth

func Auth() IAuth {
	if localAuth == nil {
		panic("IAuth implementation not registered — missing blank import of internal/logic/auth?")
	}
	return localAuth
}

func RegisterAuth(i IAuth) {
	localAuth = i
}
