// Package audit is the Phase 2 "audit interceptor": the one place that writes employee_audit_log
// rows, so every mutating repository call for employees (and, per the todo, ideally every owned
// table) gets field-level capture without each call site hand-rolling it. Callers must invoke this
// from inside an already-open dbkit.Transaction so the audit row commits atomically with the
// business write it's describing — this package never opens its own transaction.
package audit

import (
	"context"
	"fmt"

	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/util/gconv"

	"github.com/factoryhrms/hrms-backend/internal/consts"
	"github.com/factoryhrms/hrms-backend/internal/dbkit"
	"github.com/factoryhrms/hrms-backend/internal/reqctx"
	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

// Writer needs its own crypto.Envelope handle (rather than reusing dbkit's generic PII hook)
// because employee_audit_log's old_value/new_value columns don't carry the audited field's name —
// dbkit's hook keys strictly off column name, so it can't tell that a row's `new_value` holds a
// `national_id`. This package makes that call explicitly, per migration 000009's doc comment.
type Writer struct {
	envelope *crypto.Envelope
}

func NewWriter(envelope *crypto.Envelope) *Writer {
	return &Writer{envelope: envelope}
}

// defaultWriter backs the package-level convenience functions below, so Phase 3/4 call sites can
// write audit.LogRecordAction(...) instead of threading a *Writer through every service — mirrors
// dbkit's package-level envelope. Init must run once at boot before any request is served.
var defaultWriter *Writer

func Init(envelope *crypto.Envelope) {
	defaultWriter = NewWriter(envelope)
}

func LogFieldChange(ctx context.Context, employeeID, action, fieldName string, oldValue, newValue any, changeReason string) error {
	return defaultWriter.LogFieldChange(ctx, employeeID, action, fieldName, oldValue, newValue, changeReason)
}

func LogRecordAction(ctx context.Context, employeeID, action, changeReason string) error {
	return defaultWriter.LogRecordAction(ctx, employeeID, action, changeReason)
}

func DiffAndLog(ctx context.Context, employeeID string, old, new map[string]any, changeReason string) error {
	return defaultWriter.DiffAndLog(ctx, employeeID, old, new, changeReason)
}

// DecryptIfPII reverses the encryption LogFieldChange applies to old_value/new_value when
// fieldName is a PII field — the read-side counterpart, for audit-log list endpoints. A non-PII
// field's value (or an empty one) passes through unchanged.
func (w *Writer) DecryptIfPII(ctx context.Context, fieldName, value string) (string, error) {
	if value == "" || !isPIIField(fieldName) {
		return value, nil
	}
	return w.envelope.DecryptField(ctx, value)
}

func DecryptIfPII(ctx context.Context, fieldName, value string) (string, error) {
	return defaultWriter.DecryptIfPII(ctx, fieldName, value)
}

func isPIIField(fieldName string) bool {
	for _, f := range consts.EncryptedFields {
		if f == fieldName {
			return true
		}
	}
	return false
}

// LogFieldChange writes one row for a single field's old -> new transition. fieldName == "" is
// valid and means a whole-record action (CREATE/TERMINATE/ARCHIVE/...), matching the nullable
// employee_audit_log.field_name column.
func (w *Writer) LogFieldChange(ctx context.Context, employeeID, action, fieldName string, oldValue, newValue any, changeReason string) error {
	oldStr, newStr := gconv.String(oldValue), gconv.String(newValue)

	if fieldName != "" && isPIIField(fieldName) {
		var err error
		if oldStr, err = w.envelope.EncryptField(ctx, oldStr); err != nil {
			return fmt.Errorf("audit: encrypt old_value: %w", err)
		}
		if newStr, err = w.envelope.EncryptField(ctx, newStr); err != nil {
			return fmt.Errorf("audit: encrypt new_value: %w", err)
		}
	}

	row := g.Map{
		"employee_id": employeeID,
		"action":      action,
		"changed_by":  reqctx.UserID(ctx),
		"tenant_id":   reqctx.TenantID(ctx),
	}
	if fieldName != "" {
		row["field_name"] = fieldName
	}
	if oldStr != "" {
		row["old_value"] = oldStr
	}
	if newStr != "" {
		row["new_value"] = newStr
	}
	if changeReason != "" {
		row["change_reason"] = changeReason
	}
	if ip := reqctx.IPAddress(ctx); ip != "" {
		row["ip_address"] = ip
	}
	if ua := reqctx.UserAgent(ctx); ua != "" {
		row["user_agent"] = ua
	}

	_, err := dbkit.Model(ctx, "employee_audit_log").Data(row).Insert()
	if err != nil {
		return fmt.Errorf("audit: insert employee_audit_log: %w", err)
	}
	return nil
}

// LogRecordAction is LogFieldChange for a whole-record action with no single before/after field —
// e.g. CREATE, TERMINATE, ARCHIVE, RESTORE, DOC_UPLOAD.
func (w *Writer) LogRecordAction(ctx context.Context, employeeID, action, changeReason string) error {
	return w.LogFieldChange(ctx, employeeID, action, "", nil, nil, changeReason)
}

// DiffAndLog compares old and new column->value maps and writes one LogFieldChange row per changed
// field under AuditActionUpdate — the "field-level capture on every PATCH" the todo calls for.
// Fields present in only one map, or whose values differ under a plain fmt string comparison, count
// as changed; fields absent from both are ignored. Callers building `new` should only include
// columns the request actually touched, not a full row image, so untouched columns never appear as
// spurious no-op diffs.
func (w *Writer) DiffAndLog(ctx context.Context, employeeID string, old, new map[string]any, changeReason string) error {
	for field, newVal := range new {
		oldVal, existed := old[field]
		if existed && gconv.String(oldVal) == gconv.String(newVal) {
			continue
		}
		if err := w.LogFieldChange(ctx, employeeID, consts.AuditActionUpdate, field, oldVal, newVal, changeReason); err != nil {
			return err
		}
	}
	return nil
}
