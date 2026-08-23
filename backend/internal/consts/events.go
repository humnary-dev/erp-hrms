package consts

// Outbound event names (§7 INTEGRATION CONTRACTS) — the full set of 9 events this module publishes
// via the transactional outbox (internal/outbox). Downstream modules (MOD-02/03/04/05/07) key their
// consumers off these exact strings, so they're a closed set here for the same reason roles/audit
// actions are.
const (
	EventEmployeeCreated            = "EMPLOYEE_CREATED"
	EventEmployeeUpdated            = "EMPLOYEE_UPDATED"
	EventEmployeePositionChanged    = "EMPLOYEE_POSITION_CHANGED"
	EventEmployeeCodeChanged        = "EMPLOYEE_CODE_CHANGED"
	EventEmployeeTerminated         = "EMPLOYEE_TERMINATED"
	EventEmployeeReinstated         = "EMPLOYEE_REINSTATED"
	EventBankAccountChanged         = "BANK_ACCOUNT_CHANGED"
	EventDisciplinaryRecordCreated  = "DISCIPLINARY_RECORD_CREATED"
	EventDisciplinaryRecordResolved = "DISCIPLINARY_RECORD_RESOLVED"
)

// AllNotifiableEvents is the same closed set, listed for the Notification Center's routing-rules
// settings UI (internal/notify, notification_rule_setting) so it can offer every event this backend
// actually publishes without the frontend hardcoding its own copy of this list.
var AllNotifiableEvents = []string{
	EventEmployeeCreated,
	EventEmployeeUpdated,
	EventEmployeePositionChanged,
	EventEmployeeCodeChanged,
	EventEmployeeTerminated,
	EventEmployeeReinstated,
	EventBankAccountChanged,
	EventDisciplinaryRecordCreated,
	EventDisciplinaryRecordResolved,
}
