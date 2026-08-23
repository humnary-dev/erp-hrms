package settings

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/settings"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type SettingsPolicyController struct{}

func NewSettingsPolicyController() *SettingsPolicyController {
	return &SettingsPolicyController{}
}

func (c *SettingsPolicyController) AnnualLeavePaymentGet(ctx context.Context, req *v1.AnnualLeavePaymentGetReq) (*v1.AnnualLeavePaymentGetRes, error) {
	return service.SettingsPolicy().AnnualLeavePaymentGet(ctx, req)
}

func (c *SettingsPolicyController) AnnualLeavePaymentPut(ctx context.Context, req *v1.AnnualLeavePaymentPutReq) (*v1.AnnualLeavePaymentPutRes, error) {
	return service.SettingsPolicy().AnnualLeavePaymentPut(ctx, req)
}

func (c *SettingsPolicyController) AnnualLeaveEntitleTiersGet(ctx context.Context, req *v1.AnnualLeaveEntitleTiersGetReq) (*v1.AnnualLeaveEntitleTiersGetRes, error) {
	return service.SettingsPolicy().AnnualLeaveEntitleTiersGet(ctx, req)
}

func (c *SettingsPolicyController) AnnualLeaveEntitleTierCreate(ctx context.Context, req *v1.AnnualLeaveEntitleTierCreateReq) (*v1.AnnualLeaveEntitleTierCreateRes, error) {
	return service.SettingsPolicy().AnnualLeaveEntitleTierCreate(ctx, req)
}

func (c *SettingsPolicyController) AnnualLeaveEntitleTierUpdate(ctx context.Context, req *v1.AnnualLeaveEntitleTierUpdateReq) (*v1.AnnualLeaveEntitleTierUpdateRes, error) {
	return service.SettingsPolicy().AnnualLeaveEntitleTierUpdate(ctx, req)
}

func (c *SettingsPolicyController) AnnualLeaveEntitleTierDelete(ctx context.Context, req *v1.AnnualLeaveEntitleTierDeleteReq) (*v1.AnnualLeaveEntitleTierDeleteRes, error) {
	return service.SettingsPolicy().AnnualLeaveEntitleTierDelete(ctx, req)
}

func (c *SettingsPolicyController) SeniorityBonusTiersGet(ctx context.Context, req *v1.SeniorityBonusTiersGetReq) (*v1.SeniorityBonusTiersGetRes, error) {
	return service.SettingsPolicy().SeniorityBonusTiersGet(ctx, req)
}

func (c *SettingsPolicyController) SeniorityBonusTierCreate(ctx context.Context, req *v1.SeniorityBonusTierCreateReq) (*v1.SeniorityBonusTierCreateRes, error) {
	return service.SettingsPolicy().SeniorityBonusTierCreate(ctx, req)
}

func (c *SettingsPolicyController) SeniorityBonusTierUpdate(ctx context.Context, req *v1.SeniorityBonusTierUpdateReq) (*v1.SeniorityBonusTierUpdateRes, error) {
	return service.SettingsPolicy().SeniorityBonusTierUpdate(ctx, req)
}

func (c *SettingsPolicyController) SeniorityBonusTierDelete(ctx context.Context, req *v1.SeniorityBonusTierDeleteReq) (*v1.SeniorityBonusTierDeleteRes, error) {
	return service.SettingsPolicy().SeniorityBonusTierDelete(ctx, req)
}

func (c *SettingsPolicyController) SalaryTaxBracketsGet(ctx context.Context, req *v1.SalaryTaxBracketsGetReq) (*v1.SalaryTaxBracketsGetRes, error) {
	return service.SettingsPolicy().SalaryTaxBracketsGet(ctx, req)
}

func (c *SettingsPolicyController) SalaryTaxBracketCreate(ctx context.Context, req *v1.SalaryTaxBracketCreateReq) (*v1.SalaryTaxBracketCreateRes, error) {
	return service.SettingsPolicy().SalaryTaxBracketCreate(ctx, req)
}

func (c *SettingsPolicyController) SalaryTaxBracketUpdate(ctx context.Context, req *v1.SalaryTaxBracketUpdateReq) (*v1.SalaryTaxBracketUpdateRes, error) {
	return service.SettingsPolicy().SalaryTaxBracketUpdate(ctx, req)
}

func (c *SettingsPolicyController) SalaryTaxBracketDelete(ctx context.Context, req *v1.SalaryTaxBracketDeleteReq) (*v1.SalaryTaxBracketDeleteRes, error) {
	return service.SettingsPolicy().SalaryTaxBracketDelete(ctx, req)
}

func (c *SettingsPolicyController) MaternityLeavePaymentGet(ctx context.Context, req *v1.MaternityLeavePaymentGetReq) (*v1.MaternityLeavePaymentGetRes, error) {
	return service.SettingsPolicy().MaternityLeavePaymentGet(ctx, req)
}

func (c *SettingsPolicyController) MaternityLeavePaymentPut(ctx context.Context, req *v1.MaternityLeavePaymentPutReq) (*v1.MaternityLeavePaymentPutRes, error) {
	return service.SettingsPolicy().MaternityLeavePaymentPut(ctx, req)
}

func (c *SettingsPolicyController) ContractSeveranceGet(ctx context.Context, req *v1.ContractSeveranceGetReq) (*v1.ContractSeveranceGetRes, error) {
	return service.SettingsPolicy().ContractSeveranceGet(ctx, req)
}

func (c *SettingsPolicyController) ContractSeverancePut(ctx context.Context, req *v1.ContractSeverancePutReq) (*v1.ContractSeverancePutRes, error) {
	return service.SettingsPolicy().ContractSeverancePut(ctx, req)
}

func (c *SettingsPolicyController) SeniorityPaymentGet(ctx context.Context, req *v1.SeniorityPaymentGetReq) (*v1.SeniorityPaymentGetRes, error) {
	return service.SettingsPolicy().SeniorityPaymentGet(ctx, req)
}

func (c *SettingsPolicyController) SeniorityPaymentPut(ctx context.Context, req *v1.SeniorityPaymentPutReq) (*v1.SeniorityPaymentPutRes, error) {
	return service.SettingsPolicy().SeniorityPaymentPut(ctx, req)
}

func (c *SettingsPolicyController) AttendanceSettingGet(ctx context.Context, req *v1.AttendanceSettingGetReq) (*v1.AttendanceSettingGetRes, error) {
	return service.SettingsPolicy().AttendanceSettingGet(ctx, req)
}

func (c *SettingsPolicyController) AttendanceSettingPut(ctx context.Context, req *v1.AttendanceSettingPutReq) (*v1.AttendanceSettingPutRes, error) {
	return service.SettingsPolicy().AttendanceSettingPut(ctx, req)
}

func (c *SettingsPolicyController) MealAllowancePaymentGet(ctx context.Context, req *v1.MealAllowancePaymentGetReq) (*v1.MealAllowancePaymentGetRes, error) {
	return service.SettingsPolicy().MealAllowancePaymentGet(ctx, req)
}

func (c *SettingsPolicyController) MealAllowancePaymentPut(ctx context.Context, req *v1.MealAllowancePaymentPutReq) (*v1.MealAllowancePaymentPutRes, error) {
	return service.SettingsPolicy().MealAllowancePaymentPut(ctx, req)
}

func (c *SettingsPolicyController) LunchAllowancePaymentGet(ctx context.Context, req *v1.LunchAllowancePaymentGetReq) (*v1.LunchAllowancePaymentGetRes, error) {
	return service.SettingsPolicy().LunchAllowancePaymentGet(ctx, req)
}

func (c *SettingsPolicyController) LunchAllowancePaymentPut(ctx context.Context, req *v1.LunchAllowancePaymentPutReq) (*v1.LunchAllowancePaymentPutRes, error) {
	return service.SettingsPolicy().LunchAllowancePaymentPut(ctx, req)
}

func (c *SettingsPolicyController) ExceedOvertimePaymentGet(ctx context.Context, req *v1.ExceedOvertimePaymentGetReq) (*v1.ExceedOvertimePaymentGetRes, error) {
	return service.SettingsPolicy().ExceedOvertimePaymentGet(ctx, req)
}

func (c *SettingsPolicyController) ExceedOvertimePaymentPut(ctx context.Context, req *v1.ExceedOvertimePaymentPutReq) (*v1.ExceedOvertimePaymentPutRes, error) {
	return service.SettingsPolicy().ExceedOvertimePaymentPut(ctx, req)
}

func (c *SettingsPolicyController) EmploymentContractStageSettingGet(ctx context.Context, req *v1.EmploymentContractStageSettingGetReq) (*v1.EmploymentContractStageSettingGetRes, error) {
	return service.SettingsPolicy().EmploymentContractStageSettingGet(ctx, req)
}

func (c *SettingsPolicyController) EmploymentContractStageSettingPut(ctx context.Context, req *v1.EmploymentContractStageSettingPutReq) (*v1.EmploymentContractStageSettingPutRes, error) {
	return service.SettingsPolicy().EmploymentContractStageSettingPut(ctx, req)
}

func (c *SettingsPolicyController) ProfileSettingGet(ctx context.Context, req *v1.ProfileSettingGetReq) (*v1.ProfileSettingGetRes, error) {
	return service.SettingsPolicy().ProfileSettingGet(ctx, req)
}

func (c *SettingsPolicyController) ProfileSettingPut(ctx context.Context, req *v1.ProfileSettingPutReq) (*v1.ProfileSettingPutRes, error) {
	return service.SettingsPolicy().ProfileSettingPut(ctx, req)
}
