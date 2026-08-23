package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type PlantPayrollCurrencyController struct{}

func NewPlantPayrollCurrencyController() *PlantPayrollCurrencyController {
	return &PlantPayrollCurrencyController{}
}

func (c *PlantPayrollCurrencyController) Get(ctx context.Context, req *v1.PlantPayrollCurrencyGetReq) (*v1.PlantPayrollCurrencyGetRes, error) {
	return service.PlantPayrollCurrency().Get(ctx, req)
}

func (c *PlantPayrollCurrencyController) History(ctx context.Context, req *v1.PlantPayrollCurrencyHistoryGetReq) (*v1.PlantPayrollCurrencyHistoryGetRes, error) {
	return service.PlantPayrollCurrency().History(ctx, req)
}

func (c *PlantPayrollCurrencyController) Put(ctx context.Context, req *v1.PlantPayrollCurrencyPutReq) (*v1.PlantPayrollCurrencyPutRes, error) {
	return service.PlantPayrollCurrency().Put(ctx, req)
}

func (c *PlantPayrollCurrencyController) NbcRate(ctx context.Context, req *v1.PlantPayrollCurrencyNbcRateGetReq) (*v1.PlantPayrollCurrencyNbcRateGetRes, error) {
	return service.PlantPayrollCurrency().NbcRate(ctx, req)
}
