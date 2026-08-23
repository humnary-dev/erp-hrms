package service

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/settings"
)

type ISettingsPolicy interface {
	AnnualLeavePaymentGet(ctx context.Context, req *v1.AnnualLeavePaymentGetReq) (*v1.AnnualLeavePaymentGetRes, error)
	AnnualLeavePaymentPut(ctx context.Context, req *v1.AnnualLeavePaymentPutReq) (*v1.AnnualLeavePaymentPutRes, error)

	AnnualLeaveEntitleTiersGet(ctx context.Context, req *v1.AnnualLeaveEntitleTiersGetReq) (*v1.AnnualLeaveEntitleTiersGetRes, error)
	AnnualLeaveEntitleTierCreate(ctx context.Context, req *v1.AnnualLeaveEntitleTierCreateReq) (*v1.AnnualLeaveEntitleTierCreateRes, error)
	AnnualLeaveEntitleTierUpdate(ctx context.Context, req *v1.AnnualLeaveEntitleTierUpdateReq) (*v1.AnnualLeaveEntitleTierUpdateRes, error)
	AnnualLeaveEntitleTierDelete(ctx context.Context, req *v1.AnnualLeaveEntitleTierDeleteReq) (*v1.AnnualLeaveEntitleTierDeleteRes, error)

	SeniorityBonusTiersGet(ctx context.Context, req *v1.SeniorityBonusTiersGetReq) (*v1.SeniorityBonusTiersGetRes, error)
	SeniorityBonusTierCreate(ctx context.Context, req *v1.SeniorityBonusTierCreateReq) (*v1.SeniorityBonusTierCreateRes, error)
	SeniorityBonusTierUpdate(ctx context.Context, req *v1.SeniorityBonusTierUpdateReq) (*v1.SeniorityBonusTierUpdateRes, error)
	SeniorityBonusTierDelete(ctx context.Context, req *v1.SeniorityBonusTierDeleteReq) (*v1.SeniorityBonusTierDeleteRes, error)

	SalaryTaxBracketsGet(ctx context.Context, req *v1.SalaryTaxBracketsGetReq) (*v1.SalaryTaxBracketsGetRes, error)
	SalaryTaxBracketCreate(ctx context.Context, req *v1.SalaryTaxBracketCreateReq) (*v1.SalaryTaxBracketCreateRes, error)
	SalaryTaxBracketUpdate(ctx context.Context, req *v1.SalaryTaxBracketUpdateReq) (*v1.SalaryTaxBracketUpdateRes, error)
	SalaryTaxBracketDelete(ctx context.Context, req *v1.SalaryTaxBracketDeleteReq) (*v1.SalaryTaxBracketDeleteRes, error)

	MaternityLeavePaymentGet(ctx context.Context, req *v1.MaternityLeavePaymentGetReq) (*v1.MaternityLeavePaymentGetRes, error)
	MaternityLeavePaymentPut(ctx context.Context, req *v1.MaternityLeavePaymentPutReq) (*v1.MaternityLeavePaymentPutRes, error)

	ContractSeveranceGet(ctx context.Context, req *v1.ContractSeveranceGetReq) (*v1.ContractSeveranceGetRes, error)
	ContractSeverancePut(ctx context.Context, req *v1.ContractSeverancePutReq) (*v1.ContractSeverancePutRes, error)

	SeniorityPaymentGet(ctx context.Context, req *v1.SeniorityPaymentGetReq) (*v1.SeniorityPaymentGetRes, error)
	SeniorityPaymentPut(ctx context.Context, req *v1.SeniorityPaymentPutReq) (*v1.SeniorityPaymentPutRes, error)

	AttendanceSettingGet(ctx context.Context, req *v1.AttendanceSettingGetReq) (*v1.AttendanceSettingGetRes, error)
	AttendanceSettingPut(ctx context.Context, req *v1.AttendanceSettingPutReq) (*v1.AttendanceSettingPutRes, error)

	MealAllowancePaymentGet(ctx context.Context, req *v1.MealAllowancePaymentGetReq) (*v1.MealAllowancePaymentGetRes, error)
	MealAllowancePaymentPut(ctx context.Context, req *v1.MealAllowancePaymentPutReq) (*v1.MealAllowancePaymentPutRes, error)

	LunchAllowancePaymentGet(ctx context.Context, req *v1.LunchAllowancePaymentGetReq) (*v1.LunchAllowancePaymentGetRes, error)
	LunchAllowancePaymentPut(ctx context.Context, req *v1.LunchAllowancePaymentPutReq) (*v1.LunchAllowancePaymentPutRes, error)

	ExceedOvertimePaymentGet(ctx context.Context, req *v1.ExceedOvertimePaymentGetReq) (*v1.ExceedOvertimePaymentGetRes, error)
	ExceedOvertimePaymentPut(ctx context.Context, req *v1.ExceedOvertimePaymentPutReq) (*v1.ExceedOvertimePaymentPutRes, error)

	EmploymentContractStageSettingGet(ctx context.Context, req *v1.EmploymentContractStageSettingGetReq) (*v1.EmploymentContractStageSettingGetRes, error)
	EmploymentContractStageSettingPut(ctx context.Context, req *v1.EmploymentContractStageSettingPutReq) (*v1.EmploymentContractStageSettingPutRes, error)

	ProfileSettingGet(ctx context.Context, req *v1.ProfileSettingGetReq) (*v1.ProfileSettingGetRes, error)
	ProfileSettingPut(ctx context.Context, req *v1.ProfileSettingPutReq) (*v1.ProfileSettingPutRes, error)
}

var localSettingsPolicy ISettingsPolicy

func SettingsPolicy() ISettingsPolicy {
	if localSettingsPolicy == nil {
		panic("ISettingsPolicy implementation not registered — missing blank import of internal/logic/settings?")
	}
	return localSettingsPolicy
}

func RegisterSettingsPolicy(i ISettingsPolicy) {
	localSettingsPolicy = i
}
