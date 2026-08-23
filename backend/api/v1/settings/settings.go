package settings

import "github.com/gogf/gf/v2/frame/g"

// ----------------------------------------------------------------------------
// 1. Annual Leave Payment Setting (One-row per tenant)
// ----------------------------------------------------------------------------

type AnnualLeavePaymentGetReq struct {
	g.Meta `path:"/settings/annual-leave-payment" method:"get" tags:"Payroll Policy Settings" summary:"Get annual leave payment policy"`
}

type AnnualLeavePaymentGetRes struct {
	PolicyType                     string `json:"policy_type"`
	FixedMonth                     *int   `json:"fixed_month,omitempty"`
	AnniversaryIntervalMonths      *int   `json:"anniversary_interval_months,omitempty"`
	PayoutRateBasis                string `json:"payout_rate_basis"`
	UsedLeaveRateBasis             string `json:"used_leave_rate_basis"`
	TerminationRateBasis           string `json:"termination_rate_basis"`
	Avg12mIncludeMealAllowance     bool   `json:"avg12m_include_meal_allowance"`
	Avg12mIncludeContractSeverance bool   `json:"avg12m_include_contract_severance"`
	Avg12mIncludeMaternityPayment  bool   `json:"avg12m_include_maternity_payment"`
	UpdatedAt                      string `json:"updated_at,omitempty"`
}

type AnnualLeavePaymentPutReq struct {
	g.Meta                         `path:"/settings/annual-leave-payment" method:"put" tags:"Payroll Policy Settings" summary:"Update annual leave payment policy"`
	PolicyType                     string `json:"policy_type" v:"required|in:NONE,WITH_CONTRACT_SEVERANCE,ANNIVERSARY,FIXED_MONTH"`
	FixedMonth                     *int   `json:"fixed_month"`
	AnniversaryIntervalMonths      *int   `json:"anniversary_interval_months"`
	PayoutRateBasis                string `json:"payout_rate_basis" v:"required"`
	UsedLeaveRateBasis             string `json:"used_leave_rate_basis" v:"required"`
	TerminationRateBasis           string `json:"termination_rate_basis" v:"required"`
	Avg12mIncludeMealAllowance     bool   `json:"avg12m_include_meal_allowance"`
	Avg12mIncludeContractSeverance bool   `json:"avg12m_include_contract_severance"`
	Avg12mIncludeMaternityPayment  bool   `json:"avg12m_include_maternity_payment"`
}

type AnnualLeavePaymentPutRes struct{}

// ----------------------------------------------------------------------------
// 2. Annual Leave Entitlement Tiers (Multi-row schedule)
// ----------------------------------------------------------------------------

type AnnualLeaveEntitleTierItem struct {
	ID                       string  `json:"id"`
	StartYear                int     `json:"start_year"`
	AnnualLeaveAmountPerYear float64 `json:"annual_leave_amount_per_year"`
	CreatedAt                string  `json:"created_at"`
}

type AnnualLeaveEntitleTiersGetReq struct {
	g.Meta `path:"/settings/annual-leave-entitlement-tiers" method:"get" tags:"Payroll Policy Settings" summary:"List annual leave entitlement tiers"`
}

type AnnualLeaveEntitleTiersGetRes struct {
	g.Meta `mime:"application/json"`
	Data   []AnnualLeaveEntitleTierItem `json:"data"`
}

type AnnualLeaveEntitleTierCreateReq struct {
	g.Meta                   `path:"/settings/annual-leave-entitlement-tiers" method:"post" tags:"Payroll Policy Settings" summary:"Create annual leave entitlement tier"`
	StartYear                int     `json:"start_year" v:"min:0"`
	AnnualLeaveAmountPerYear float64 `json:"annual_leave_amount_per_year" v:"required|min:0"`
}

type AnnualLeaveEntitleTierCreateRes struct {
	ID string `json:"id"`
}

type AnnualLeaveEntitleTierUpdateReq struct {
	g.Meta                   `path:"/settings/annual-leave-entitlement-tiers/:id" method:"patch" tags:"Payroll Policy Settings" summary:"Update annual leave entitlement tier"`
	ID                       string  `json:"id" v:"required"`
	StartYear                int     `json:"start_year" v:"min:0"`
	AnnualLeaveAmountPerYear float64 `json:"annual_leave_amount_per_year" v:"required|min:0"`
}

type AnnualLeaveEntitleTierUpdateRes struct{}

type AnnualLeaveEntitleTierDeleteReq struct {
	g.Meta `path:"/settings/annual-leave-entitlement-tiers/:id" method:"delete" tags:"Payroll Policy Settings" summary:"Delete annual leave entitlement tier"`
	ID     string `json:"id" v:"required"`
}

type AnnualLeaveEntitleTierDeleteRes struct{}

// ----------------------------------------------------------------------------
// 3. Seniority Bonus Tiers (Multi-row schedule)
// ----------------------------------------------------------------------------

type SeniorityBonusTierItem struct {
	ID                     string  `json:"id"`
	SeniorityStartYear     int     `json:"seniority_start_year"`
	SeniorityBonusPerMonth float64 `json:"seniority_bonus_per_month"`
	CreatedAt              string  `json:"created_at"`
}

type SeniorityBonusTiersGetReq struct {
	g.Meta `path:"/settings/seniority-bonus-tiers" method:"get" tags:"Payroll Policy Settings" summary:"List seniority bonus tiers"`
}

type SeniorityBonusTiersGetRes struct {
	g.Meta `mime:"application/json"`
	Data   []SeniorityBonusTierItem `json:"data"`
}

type SeniorityBonusTierCreateReq struct {
	g.Meta                 `path:"/settings/seniority-bonus-tiers" method:"post" tags:"Payroll Policy Settings" summary:"Create seniority bonus tier"`
	SeniorityStartYear     int     `json:"seniority_start_year" v:"min:0"`
	SeniorityBonusPerMonth float64 `json:"seniority_bonus_per_month" v:"required|min:0"`
}

type SeniorityBonusTierCreateRes struct {
	ID string `json:"id"`
}

type SeniorityBonusTierUpdateReq struct {
	g.Meta                 `path:"/settings/seniority-bonus-tiers/:id" method:"patch" tags:"Payroll Policy Settings" summary:"Update seniority bonus tier"`
	ID                     string  `json:"id" v:"required"`
	SeniorityStartYear     int     `json:"seniority_start_year" v:"min:0"`
	SeniorityBonusPerMonth float64 `json:"seniority_bonus_per_month" v:"required|min:0"`
}

type SeniorityBonusTierUpdateRes struct{}

type SeniorityBonusTierDeleteReq struct {
	g.Meta `path:"/settings/seniority-bonus-tiers/:id" method:"delete" tags:"Payroll Policy Settings" summary:"Delete seniority bonus tier"`
	ID     string `json:"id" v:"required"`
}

type SeniorityBonusTierDeleteRes struct{}

// ----------------------------------------------------------------------------
// 4. Salary Tax Brackets (Multi-row schedule)
// ----------------------------------------------------------------------------

type SalaryTaxBracketItem struct {
	ID                 string  `json:"id"`
	StartAmount        float64 `json:"start_amount"`
	RateByPercentage   float64 `json:"rate_by_percentage"`
	DeductionAllowance float64 `json:"deduction_allowance"`
	CreatedAt          string  `json:"created_at"`
}

type SalaryTaxBracketsGetReq struct {
	g.Meta `path:"/settings/salary-tax-brackets" method:"get" tags:"Payroll Policy Settings" summary:"List salary tax progressive brackets"`
}

type SalaryTaxBracketsGetRes struct {
	g.Meta `mime:"application/json"`
	Data   []SalaryTaxBracketItem `json:"data"`
}

type SalaryTaxBracketCreateReq struct {
	g.Meta             `path:"/settings/salary-tax-brackets" method:"post" tags:"Payroll Policy Settings" summary:"Create salary tax bracket"`
	StartAmount        float64 `json:"start_amount" v:"min:0"`
	RateByPercentage   float64 `json:"rate_by_percentage" v:"required|min:0|max:100"`
	DeductionAllowance float64 `json:"deduction_allowance" v:"min:0"`
}

type SalaryTaxBracketCreateRes struct {
	ID string `json:"id"`
}

type SalaryTaxBracketUpdateReq struct {
	g.Meta             `path:"/settings/salary-tax-brackets/:id" method:"patch" tags:"Payroll Policy Settings" summary:"Update salary tax bracket"`
	ID                 string  `json:"id" v:"required"`
	StartAmount        float64 `json:"start_amount" v:"min:0"`
	RateByPercentage   float64 `json:"rate_by_percentage" v:"required|min:0|max:100"`
	DeductionAllowance float64 `json:"deduction_allowance" v:"min:0"`
}

type SalaryTaxBracketUpdateRes struct{}

type SalaryTaxBracketDeleteReq struct {
	g.Meta `path:"/settings/salary-tax-brackets/:id" method:"delete" tags:"Payroll Policy Settings" summary:"Delete salary tax bracket"`
	ID     string `json:"id" v:"required"`
}

type SalaryTaxBracketDeleteRes struct{}

// ----------------------------------------------------------------------------
// 5. Maternity Leave Payment Setting (One-row per tenant)
// ----------------------------------------------------------------------------

type MaternityLeavePaymentGetReq struct {
	g.Meta `path:"/settings/maternity-leave-payment" method:"get" tags:"Payroll Policy Settings" summary:"Get maternity leave payment policy"`
}

type MaternityLeavePaymentGetRes struct {
	IsSeparated                     bool    `json:"is_separated"`
	MinSeniorityYears               float64 `json:"min_seniority_years"`
	PaymentMultiplier               float64 `json:"payment_multiplier"`
	Avg12mIncludeMealAllowance      bool    `json:"avg12m_include_meal_allowance"`
	Avg12mIncludeLunchAllowance     bool    `json:"avg12m_include_lunch_allowance"`
	Avg12mIncludeAnnualLeavePayment bool    `json:"avg12m_include_annual_leave_payment"`
	Avg12mIncludeContractSeverance  bool    `json:"avg12m_include_contract_severance"`
	Avg12mIncludeSeniorityPayment   bool    `json:"avg12m_include_seniority_payment"`
	UpdatedAt                       string  `json:"updated_at,omitempty"`
}

type MaternityLeavePaymentPutReq struct {
	g.Meta                          `path:"/settings/maternity-leave-payment" method:"put" tags:"Payroll Policy Settings" summary:"Update maternity leave payment policy"`
	IsSeparated                     bool    `json:"is_separated"`
	MinSeniorityYears               float64 `json:"min_seniority_years" v:"required|min:0"`
	PaymentMultiplier               float64 `json:"payment_multiplier" v:"required|min:0"`
	Avg12mIncludeMealAllowance      bool    `json:"avg12m_include_meal_allowance"`
	Avg12mIncludeLunchAllowance     bool    `json:"avg12m_include_lunch_allowance"`
	Avg12mIncludeAnnualLeavePayment bool    `json:"avg12m_include_annual_leave_payment"`
	Avg12mIncludeContractSeverance  bool    `json:"avg12m_include_contract_severance"`
	Avg12mIncludeSeniorityPayment   bool    `json:"avg12m_include_seniority_payment"`
}

type MaternityLeavePaymentPutRes struct{}

// ----------------------------------------------------------------------------
// 6. Contract Severance Setting (One-row per tenant)
// ----------------------------------------------------------------------------

type ContractSeveranceGetReq struct {
	g.Meta `path:"/settings/contract-severance" method:"get" tags:"Payroll Policy Settings" summary:"Get contract severance policy"`
}

type ContractSeveranceGetRes struct {
	IsSeparate                      bool   `json:"is_separate"`
	LastSalaryIncluded              bool   `json:"last_salary_included"`
	ProbationSeveranceEnabled       bool   `json:"probation_severance_enabled"`
	ContractSeveranceEnabled        bool   `json:"contract_severance_enabled"`
	IncludeTerminationPayment       bool   `json:"include_termination_payment"`
	SeparatedMealAllowanceIncluded  bool   `json:"separated_meal_allowance_included"`
	SeparatedLunchAllowanceIncluded bool   `json:"separated_lunch_allowance_included"`
	SeparatedAnnualLeaveIncluded    bool   `json:"separated_annual_leave_included"`
	SeparatedMaternityLeaveIncluded bool   `json:"separated_maternity_leave_included"`
	UpdatedAt                       string `json:"updated_at,omitempty"`
}

type ContractSeverancePutReq struct {
	g.Meta                          `path:"/settings/contract-severance" method:"put" tags:"Payroll Policy Settings" summary:"Update contract severance policy"`
	IsSeparate                      bool `json:"is_separate"`
	LastSalaryIncluded              bool `json:"last_salary_included"`
	ProbationSeveranceEnabled       bool `json:"probation_severance_enabled"`
	ContractSeveranceEnabled        bool `json:"contract_severance_enabled"`
	IncludeTerminationPayment       bool `json:"include_termination_payment"`
	SeparatedMealAllowanceIncluded  bool `json:"separated_meal_allowance_included"`
	SeparatedLunchAllowanceIncluded bool `json:"separated_lunch_allowance_included"`
	SeparatedAnnualLeaveIncluded    bool `json:"separated_annual_leave_included"`
	SeparatedMaternityLeaveIncluded bool `json:"separated_maternity_leave_included"`
}

type ContractSeverancePutRes struct{}

// ----------------------------------------------------------------------------
// 7. Seniority Payment Setting (One-row per tenant)
// ----------------------------------------------------------------------------

type SeniorityPaymentGetReq struct {
	g.Meta `path:"/settings/seniority-payment" method:"get" tags:"Payroll Policy Settings" summary:"Get seniority payment policy"`
}

type SeniorityPaymentGetRes struct {
	SeniorityPaymentDayPerSemester float64 `json:"seniority_payment_day_per_semester"`
	MinimumWorkingDaysThreshold    int     `json:"minimum_working_days_threshold"`
	IsSeparated                    bool    `json:"is_separated"`
	SeparatedSeniorityIncluded     bool    `json:"separated_seniority_included"`
	SeparatedWageIncluded          bool    `json:"separated_wage_included"`
	SeparatedBonusIncluded         bool    `json:"separated_bonus_included"`
	SeparatedAllowanceIncluded     bool    `json:"separated_allowance_included"`
	UpdatedAt                      string  `json:"updated_at,omitempty"`
}

type SeniorityPaymentPutReq struct {
	g.Meta                         `path:"/settings/seniority-payment" method:"put" tags:"Payroll Policy Settings" summary:"Update seniority payment policy"`
	SeniorityPaymentDayPerSemester float64 `json:"seniority_payment_day_per_semester" v:"required|min:0"`
	MinimumWorkingDaysThreshold    int     `json:"minimum_working_days_threshold" v:"required|min:0"`
	IsSeparated                    bool    `json:"is_separated"`
	SeparatedSeniorityIncluded     bool    `json:"separated_seniority_included"`
	SeparatedWageIncluded          bool    `json:"separated_wage_included"`
	SeparatedBonusIncluded         bool    `json:"separated_bonus_included"`
	SeparatedAllowanceIncluded     bool    `json:"separated_allowance_included"`
}

type SeniorityPaymentPutRes struct{}

// ----------------------------------------------------------------------------
// 8. Attendance Setting (One-row per tenant)
// ----------------------------------------------------------------------------

type AttendanceSettingGetReq struct {
	g.Meta `path:"/settings/attendance" method:"get" tags:"Attendance Policy Settings" summary:"Get attendance policy"`
}

type AttendanceSettingGetRes struct {
	FlexibleShift                                          bool   `json:"flexible_shift"`
	ComplianceFlagNormalDay                                bool   `json:"compliance_flag_normal_day"`
	ComplianceFlagSunday                                   bool   `json:"compliance_flag_sunday"`
	ComplianceFlagHoliday                                  bool   `json:"compliance_flag_holiday"`
	EmployeeAccommodationsCanCalculateOvertime             bool   `json:"employee_accommodations_can_calculate_overtime"`
	SecondDayBecomesFirstIfMonthStartsOnDayOffOrHoliday    bool   `json:"second_day_becomes_first_if_month_starts_on_day_off_or_holiday"`
	AutoClearAttendanceLogAfterDownload                    bool   `json:"auto_clear_attendance_log_after_download"`
	AllowanceEmployeeUsedAnnualLeaveOverAnnualLeaveBalance bool   `json:"allowance_employee_used_annual_leave_over_annual_leave_balance"`
	UpdatedAt                                              string `json:"updated_at,omitempty"`
}

type AttendanceSettingPutReq struct {
	g.Meta                                                 `path:"/settings/attendance" method:"put" tags:"Attendance Policy Settings" summary:"Update attendance policy"`
	FlexibleShift                                          bool `json:"flexible_shift"`
	ComplianceFlagNormalDay                                bool `json:"compliance_flag_normal_day"`
	ComplianceFlagSunday                                   bool `json:"compliance_flag_sunday"`
	ComplianceFlagHoliday                                  bool `json:"compliance_flag_holiday"`
	EmployeeAccommodationsCanCalculateOvertime             bool `json:"employee_accommodations_can_calculate_overtime"`
	SecondDayBecomesFirstIfMonthStartsOnDayOffOrHoliday    bool `json:"second_day_becomes_first_if_month_starts_on_day_off_or_holiday"`
	AutoClearAttendanceLogAfterDownload                    bool `json:"auto_clear_attendance_log_after_download"`
	AllowanceEmployeeUsedAnnualLeaveOverAnnualLeaveBalance bool `json:"allowance_employee_used_annual_leave_over_annual_leave_balance"`
}

type AttendanceSettingPutRes struct{}

// ----------------------------------------------------------------------------
// 9. Meal Allowance Payment Setting
// ----------------------------------------------------------------------------

type MealAllowancePaymentGetReq struct {
	g.Meta `path:"/settings/meal-allowance-payment" method:"get" tags:"Payroll Policy Settings" summary:"Get meal allowance payment policy"`
}

type MealAllowancePaymentGetRes struct {
	IsSeparated    bool   `json:"is_separated"`
	OtMealIncluded bool   `json:"ot_meal_included"`
	UpdatedAt      string `json:"updated_at,omitempty"`
}

type MealAllowancePaymentPutReq struct {
	g.Meta         `path:"/settings/meal-allowance-payment" method:"put" tags:"Payroll Policy Settings" summary:"Update meal allowance payment policy"`
	IsSeparated    bool `json:"is_separated"`
	OtMealIncluded bool `json:"ot_meal_included"`
}

type MealAllowancePaymentPutRes struct{}

// ----------------------------------------------------------------------------
// 10. Lunch Allowance Payment Setting
// ----------------------------------------------------------------------------

type LunchAllowancePaymentGetReq struct {
	g.Meta `path:"/settings/lunch-allowance-payment" method:"get" tags:"Payroll Policy Settings" summary:"Get lunch allowance payment policy"`
}

type LunchAllowancePaymentGetRes struct {
	IsSeparated        bool     `json:"is_separated"`
	EligibilityBasis   string   `json:"eligibility_basis"`
	MinimumNormalHours *float64 `json:"minimum_normal_hours,omitempty"`
	UpdatedAt          string   `json:"updated_at,omitempty"`
}

type LunchAllowancePaymentPutReq struct {
	g.Meta             `path:"/settings/lunch-allowance-payment" method:"put" tags:"Payroll Policy Settings" summary:"Update lunch allowance payment policy"`
	IsSeparated        bool     `json:"is_separated"`
	EligibilityBasis   string   `json:"eligibility_basis" v:"required|in:ALWAYS,NORMAL_HOURS_MIN,FULL_SHIFT_ONLY"`
	MinimumNormalHours *float64 `json:"minimum_normal_hours"`
}

type LunchAllowancePaymentPutRes struct{}

// ----------------------------------------------------------------------------
// 11. Exceed Overtime Payment Setting
// ----------------------------------------------------------------------------

type ExceedOvertimePaymentGetReq struct {
	g.Meta `path:"/settings/exceed-overtime-payment" method:"get" tags:"Payroll Policy Settings" summary:"Get exceed overtime payment policy"`
}

type ExceedOvertimePaymentGetRes struct {
	IsSeparated                bool    `json:"is_separated"`
	OtMealAllowancePerHourRiel float64 `json:"ot_meal_allowance_per_hour_riel"`
	UpdatedAt                  string  `json:"updated_at,omitempty"`
}

type ExceedOvertimePaymentPutReq struct {
	g.Meta                     `path:"/settings/exceed-overtime-payment" method:"put" tags:"Payroll Policy Settings" summary:"Update exceed overtime payment policy"`
	IsSeparated                bool    `json:"is_separated"`
	OtMealAllowancePerHourRiel float64 `json:"ot_meal_allowance_per_hour_riel" v:"min:0"`
}

type ExceedOvertimePaymentPutRes struct{}

// ----------------------------------------------------------------------------
// 12. Employment Contract Stage Setting (One-row per tenant)
// ----------------------------------------------------------------------------

type EmploymentContractStageSettingGetReq struct {
	g.Meta `path:"/settings/employment-contract-stage" method:"get" tags:"Workforce Stage Settings" summary:"Get contract stage progression policy"`
}

type EmploymentContractStageSettingGetRes struct {
	ProbationDurationMonths     int    `json:"probation_duration_months"`
	FdcRenewalDurationMonths    int    `json:"fdc_renewal_duration_months"`
	FdcCumulativeCapMonths      int    `json:"fdc_cumulative_cap_months"`
	FdcBridgeDurationMonths     int    `json:"fdc_bridge_duration_months"`
	AutoConvertToPermanentAtCap bool   `json:"auto_convert_to_permanent_at_cap"`
	ProbationContractTypeID     string `json:"probation_contract_type_id,omitempty"`
	FdcContractTypeID           string `json:"fdc_contract_type_id,omitempty"`
	PermanentContractTypeID     string `json:"permanent_contract_type_id,omitempty"`
	UpdatedAt                   string `json:"updated_at,omitempty"`
}

type EmploymentContractStageSettingPutReq struct {
	g.Meta                      `path:"/settings/employment-contract-stage" method:"put" tags:"Workforce Stage Settings" summary:"Update contract stage progression policy"`
	ProbationDurationMonths     int    `json:"probation_duration_months" v:"required|min:1"`
	FdcRenewalDurationMonths    int    `json:"fdc_renewal_duration_months" v:"required|min:1"`
	FdcCumulativeCapMonths      int    `json:"fdc_cumulative_cap_months" v:"required|min:1"`
	FdcBridgeDurationMonths     int    `json:"fdc_bridge_duration_months" v:"min:0"`
	AutoConvertToPermanentAtCap bool   `json:"auto_convert_to_permanent_at_cap"`
	ProbationContractTypeID     string `json:"probation_contract_type_id"`
	FdcContractTypeID           string `json:"fdc_contract_type_id"`
	PermanentContractTypeID     string `json:"permanent_contract_type_id"`
}

type EmploymentContractStageSettingPutRes struct{}

// ----------------------------------------------------------------------------
// 13. Profile Setting (One-row per tenant — hiring/ID/wage/contract-end policy)
// ----------------------------------------------------------------------------

type ProfileSettingGetReq struct {
	g.Meta `path:"/settings/profile" method:"get" tags:"Workforce Stage Settings" summary:"Get tenant profile policy settings"`
}

type ProfileSettingGetRes struct {
	AgeRestriction              int     `json:"age_restriction"`
	NationalIDLengthRestriction int     `json:"national_id_length_restriction"`
	NssfIDLengthRestriction     int     `json:"nssf_id_length_restriction"`
	MaxBasicWageMonthly         float64 `json:"max_basic_wage_monthly"`
	ContractEndPattern          string  `json:"contract_end_pattern"`
	ContractEndDayThreshold     int     `json:"contract_end_day_threshold"`
	ContractExpiryAlertDays     int     `json:"contract_expiry_alert_days"`
	AutoPromoteBasicWageMonthly bool    `json:"auto_promote_basic_wage_monthly"`
	UpdatedAt                   string  `json:"updated_at,omitempty"`
}

type ProfileSettingPutReq struct {
	g.Meta                      `path:"/settings/profile" method:"put" tags:"Workforce Stage Settings" summary:"Update tenant profile policy settings"`
	AgeRestriction              int     `json:"age_restriction" v:"required|min:14"`
	NationalIDLengthRestriction int     `json:"national_id_length_restriction" v:"required|min:1"`
	NssfIDLengthRestriction     int     `json:"nssf_id_length_restriction" v:"required|min:1"`
	MaxBasicWageMonthly         float64 `json:"max_basic_wage_monthly" v:"required|min:0"`
	ContractEndPattern          string  `json:"contract_end_pattern" v:"required|in:NORMAL,ROUND_DOWN_MONTH_END,DAY_THRESHOLD_SPLIT"`
	ContractEndDayThreshold     int     `json:"contract_end_day_threshold" v:"min:1|max:31"`
	ContractExpiryAlertDays     int     `json:"contract_expiry_alert_days" v:"required|min:1"`
	AutoPromoteBasicWageMonthly bool    `json:"auto_promote_basic_wage_monthly"`
}

type ProfileSettingPutRes struct{}
