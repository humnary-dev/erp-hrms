package consts

// Plant-scoped notification types (configured per plant, separate from tenant-wide events).
const (
	PlantNotificationDocumentExpiring            = "DOCUMENT_EXPIRING"
	PlantNotificationEmployeeTerminated            = "EMPLOYEE_TERMINATED"
	PlantNotificationEmployeeCreated             = "EMPLOYEE_CREATED"
	PlantNotificationEmployeeJoinDateChanged     = "EMPLOYEE_JOIN_DATE_CHANGED"
	PlantNotificationEmployeeTransferred         = "EMPLOYEE_TRANSFERRED"
	PlantNotificationPositionCompensationChanged = "POSITION_COMPENSATION_CHANGED"
	PlantNotificationProbationContractExpiring   = "PROBATION_CONTRACT_EXPIRING"
	PlantNotificationFDCContractExpiring         = "FDC_CONTRACT_EXPIRING"
	PlantNotificationUDCContractExpiring         = "UDC_CONTRACT_EXPIRING"
)

var PlantNotificationTypes = []string{
	PlantNotificationDocumentExpiring,
	PlantNotificationEmployeeTerminated,
	PlantNotificationEmployeeCreated,
	PlantNotificationEmployeeJoinDateChanged,
	PlantNotificationEmployeeTransferred,
	PlantNotificationPositionCompensationChanged,
	PlantNotificationProbationContractExpiring,
	PlantNotificationFDCContractExpiring,
	PlantNotificationUDCContractExpiring,
}

const (
	PlantNotificationTimingImmediate  = "IMMEDIATE"
	PlantNotificationTimingDaysBefore = "DAYS_BEFORE"
)

// DefaultDaysBeforeDocumentExpiring is the sample default from the product ask (45 days).
const DefaultDaysBeforeDocumentExpiring = 45

// DefaultDaysBeforeContractExpiring mirrors profile_setting.contract_expiry_alert_days (15).
const DefaultDaysBeforeContractExpiring = 15

// DefaultDaysBeforeForPlantNotification returns the product default lead time for DAYS_BEFORE types.
func DefaultDaysBeforeForPlantNotification(notificationType string) int {
	switch notificationType {
	case PlantNotificationDocumentExpiring:
		return DefaultDaysBeforeDocumentExpiring
	case PlantNotificationProbationContractExpiring,
		PlantNotificationFDCContractExpiring,
		PlantNotificationUDCContractExpiring:
		return DefaultDaysBeforeContractExpiring
	default:
		return 0
	}
}

// IsDaysBeforePlantNotification reports whether notificationType uses scheduled lookahead scanning.
func IsDaysBeforePlantNotification(notificationType string) bool {
	switch notificationType {
	case PlantNotificationDocumentExpiring,
		PlantNotificationProbationContractExpiring,
		PlantNotificationFDCContractExpiring,
		PlantNotificationUDCContractExpiring:
		return true
	default:
		return false
	}
}
