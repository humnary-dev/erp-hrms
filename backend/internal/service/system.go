package service

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/system"
)

// ISystem is the service-layer interface for operational endpoints. internal/logic/system provides
// the implementation and registers itself via RegisterSystem from an init(), so the controller layer
// only ever depends on this interface, never the concrete logic package — standard GoFrame
// controller/service/logic separation.
type ISystem interface {
	Healthz(ctx context.Context, req *v1.HealthzReq) (res *v1.HealthzRes, err error)
}

var localSystem ISystem

func System() ISystem {
	if localSystem == nil {
		panic("ISystem implementation not registered — missing blank import of internal/logic/system?")
	}
	return localSystem
}

func RegisterSystem(i ISystem) {
	localSystem = i
}
