package workforce

import (
	"github.com/factoryhrms/hrms-backend/internal/service"
)

// positionCompensationService implements service.IPositionCompensation — split across several
// files in this package (position_compensation_*.go) by sub-area, since the interface itself
// covers 8 different tables' worth of endpoints.
type positionCompensationService struct{}

func init() {
	service.RegisterPositionCompensation(&positionCompensationService{})
}
