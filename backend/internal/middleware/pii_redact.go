// Package middleware holds cross-cutting request/logging handlers shared by every controller.
package middleware

import (
	"context"
	"regexp"

	"github.com/gogf/gf/v2/os/glog"

	"github.com/factoryhrms/hrms-backend/internal/consts"
)

// piiFieldPattern matches `"field_name": "value"` (JSON) and `field_name=value` / `field_name: value`
// (struct-dump, form-encoded, or key-value log lines) for every name in consts.EncryptedFields, case
// insensitive. Built once at package init since consts.EncryptedFields is static.
var piiFieldPattern = buildPIIFieldPattern()

func buildPIIFieldPattern() *regexp.Regexp {
	group := ""
	for i, field := range consts.EncryptedFields {
		if i > 0 {
			group += "|"
		}
		group += regexp.QuoteMeta(field)
	}
	// Captures the quoted-or-bare field name (group 1) and drops everything up to the next
	// delimiter (`"`, `,`, `}`, whitespace) as the redacted value.
	return regexp.MustCompile(`(?i)("?(?:` + group + `)"?\s*[:=]\s*)("[^"]*"|[^\s,}]+)`)
}

const redactedValue = `"[REDACTED]"`

// PIIRedactHandler is a glog.Handler that scrubs known-PII field values out of every log line
// before it reaches any sink (stdout, file, log aggregator). This is a defense-in-depth backstop —
// application code should never log raw PII in the first place — but a stray `%+v` on an `employees`
// struct, an error message that echoes a request body, or a third-party library's debug log are all
// realistic ways a plaintext national_id/mobile_primary/etc. leaks into logs otherwise. §8 requires
// PII never appear in logs; this is enforced here rather than trusted to callers to remember.
func PIIRedactHandler(ctx context.Context, in *glog.HandlerInput) {
	in.Content = piiFieldPattern.ReplaceAllString(in.Content, "${1}"+redactedValue)
	for i, v := range in.Values {
		if s, ok := v.(string); ok {
			in.Values[i] = piiFieldPattern.ReplaceAllString(s, "${1}"+redactedValue)
		}
	}
	in.Next(ctx)
}
