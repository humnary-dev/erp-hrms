package consts

// Audit actions written to employee_audit_log.action (§3.8). Kept as a closed Go const set for the
// same reason as the role list in roles.go — every writer of an audit row picks from this set
// rather than typing a free-form string that could silently drift from what readers expect.
const (
	AuditActionCreate                   = "CREATE"
	AuditActionUpdate                   = "UPDATE"
	AuditActionTerminate                = "TERMINATE"
	AuditActionReinstate                = "REINSTATE"
	AuditActionArchive                  = "ARCHIVE"
	AuditActionRestore                  = "RESTORE"
	AuditActionBiometricEnroll          = "BIOMETRIC_ENROLL"
	AuditActionDocUpload                = "DOC_UPLOAD"
	AuditActionDisciplinaryRecordCreate = "DISCIPLINARY_RECORD_CREATE"
	AuditActionDisciplinaryRecordUpdate = "DISCIPLINARY_RECORD_UPDATE"
	AuditActionDisciplinaryScanUpload   = "DISCIPLINARY_SCAN_UPLOAD"
	AuditActionEmpCodeRegenerate        = "EMP_CODE_REGENERATE"
	AuditActionPIIErasure               = "PII_ERASURE"
	AuditActionBankAccountUnmask        = "BANK_ACCOUNT_UNMASK" // §8: unmask restricted to PAYROLL_MANAGER, separately audit-logged
	AuditActionPIIAccess                = "PII_ACCESS"          // §8: "PII field access logged ... with actor IP and user-agent" — written on every PII-bearing read, not just writes
	AuditActionDocumentAccess           = "DOCUMENT_ACCESS"     // §8: document list/download is a read-access event distinct from DOC_UPLOAD
	AuditActionDisciplinaryAccess       = "DISCIPLINARY_ACCESS" // §8: disciplinary list/detail read, mirrors AuditActionPIIAccess for the disciplinary table
	AuditActionBiometricConsentUpload   = "BIOMETRIC_CONSENT_UPLOAD"
	AuditActionDataExport               = "DATA_EXPORT" // §8: "bulk export ... is logged as a data access event"
	AuditActionRetentionPurge           = "RETENTION_PURGE"
	AuditActionPhotoUpload              = "PHOTO_UPLOAD"
)
