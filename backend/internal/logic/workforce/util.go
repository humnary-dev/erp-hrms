package workforce

import (
	"time"

	"github.com/gogf/gf/v2/database/gdb"

	"github.com/factoryhrms/hrms-backend/utility/crypto"
)

// nowSQL is a raw SQL now() expression for use as a g.Map value in Data(...) calls, so timestamp
// columns get the database's clock rather than the app server's (relevant if they ever drift).
func nowSQL() any {
	return gdb.Raw("now()")
}

// nullableString turns "" into nil so an optional FK column gets SQL NULL instead of an empty
// string (which Postgres would reject for a uuid column).
func nullableString(s string) any {
	if s == "" {
		return nil
	}
	return s
}

// mobileHashOrNil hashes an optional secondary-phone value the same deterministic way
// mobile_primary_hash is populated, or returns nil (SQL NULL) when there's no secondary number —
// mirrors nullableString's "" -> nil behavior but for the hash sibling column instead of the
// plaintext-bound one, so an absent mobile_secondary never matches an exact-search hash of "".
func mobileHashOrNil(s string) any {
	if s == "" {
		return nil
	}
	return crypto.HashForLookup(s)
}

// defaultString returns fallback when s is empty — for optional request fields that have a DDL
// default (e.g. employees.pay_frequency defaults to 'MONTHLY') that an explicit INSERT column list
// bypasses.
func defaultString(s, fallback string) string {
	if s == "" {
		return fallback
	}
	return s
}

// parseDateOrNow parses a "YYYY-MM-DD" date string, falling back to today if s is empty or
// unparseable — used for optional effective-date fields where a caller reasonably expects "now" as
// the default rather than a validation error.
func parseDateOrNow(s string) time.Time {
	if s == "" {
		return time.Now()
	}
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		return time.Now()
	}
	return t
}
