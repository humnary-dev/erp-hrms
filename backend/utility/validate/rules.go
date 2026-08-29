// Package validate registers this module's tenant-configurable gvalid custom rules —
// `national-id-length` and `min-age`, both driven by the calling tenant's profile_setting (§3.16)
// rather than a fixed constant, since that restriction is a per-tenant setting (§5's
// profile_setting-driven validation). Register once at boot via RegisterRules; every request DTO
// struct tag then just references the rule by name, e.g.:
//
//	NationalID  string `v:"required|national-id-length"`
//	DateOfBirth string `v:"required|date|min-age:join_date"`
package validate

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/gogf/gf/v2/util/gvalid"

	"github.com/factoryhrms/hrms-backend/internal/tenantsettings"
)

var (
	phoneRegex       = regexp.MustCompile(`^\+?[0-9\s\-().]{6,20}$`)
	bankAccountRegex = regexp.MustCompile(`^[0-9A-Za-z\-]{4,34}$`)
	swiftCodeRegex   = regexp.MustCompile(`^[A-Za-z0-9]{8}([A-Za-z0-9]{3})?$`)
	uuidRegex        = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
)

func RegisterRules() {
	gvalid.RegisterRule("national-id-length", nationalIDLengthRule)
	gvalid.RegisterRule("nssf-id-length", nssfIDLengthRule)
	gvalid.RegisterRule("min-age", minAgeRule)
	gvalid.RegisterRule("phone", phoneRule)
	gvalid.RegisterRule("bank-account", bankAccountRule)
	gvalid.RegisterRule("swift-code", swiftCodeRule)
	gvalid.RegisterRule("uuid", uuidRule)
}

// nationalIDLengthRule enforces profile_setting.national_id_length_restriction (§3.16) — an exact
// length, tenant-configurable, not a fixed constant (a hardcoded `length:8` rule would be wrong for
// any tenant that isn't using the 8-character default).
func nationalIDLengthRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil // `required` (if present) owns emptiness; this rule only checks length.
	}
	settings, err := tenantsettings.Load(ctx)
	if err != nil {
		return fmt.Errorf("validate national ID length: %w", err)
	}
	if got := len(in.Value.String()); got != settings.NationalIDLengthRestriction {
		return fmt.Errorf("national ID must be exactly %d characters, got %d", settings.NationalIDLengthRestriction, got)
	}
	return nil
}

// minAgeRule enforces profile_setting.age_restriction (§3.16): the field this rule is attached to
// must be a date_of_birth, and its parameter names the sibling field in the same request struct to
// measure age *as of* — normally join_date, since minimum hiring age is evaluated at hire, not
// today. Rule text is "min-age:join_date"; in.Rule carries that whole string, so the parameter is
// split out here rather than being a separate RegisterRule per reference field.
func minAgeRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil
	}

	_, param, _ := strings.Cut(in.Rule, ":")
	if param == "" {
		return fmt.Errorf("min-age rule requires a reference field, e.g. min-age:join_date")
	}

	dob, err := parseDate(in.Value.String())
	if err != nil {
		return fmt.Errorf("date_of_birth: %w", err)
	}

	sibling, ok := in.Data.Map()[param]
	if !ok {
		return fmt.Errorf("min-age: reference field %q not present in request", param)
	}
	asOf, err := parseDate(fmt.Sprint(sibling))
	if err != nil {
		return fmt.Errorf("%s: %w", param, err)
	}

	settings, err := tenantsettings.Load(ctx)
	if err != nil {
		return fmt.Errorf("validate min age: %w", err)
	}

	age := yearsBetween(dob, asOf)
	if age < settings.AgeRestriction {
		return fmt.Errorf("employee must be at least %d years old as of %s (is %d)", settings.AgeRestriction, param, age)
	}
	return nil
}

func parseDate(s string) (time.Time, error) {
	for _, layout := range []string{"2006-01-02", time.RFC3339} {
		if t, err := time.Parse(layout, s); err == nil {
			return t, nil
		}
	}
	return time.Time{}, fmt.Errorf("invalid date %q, want YYYY-MM-DD", s)
}

func yearsBetween(from, to time.Time) int {
	years := to.Year() - from.Year()
	// Not yet had this year's birthday as of `to` -> subtract one.
	if to.Month() < from.Month() || (to.Month() == from.Month() && to.Day() < from.Day()) {
		years--
	}
	return years
}

// phoneRule validates that a phone/mobile string has a valid phone format:
// optional leading '+', digits, spaces, hyphens, dots, parentheses, with between 6 and 16 digits.
func phoneRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil // `required` owns emptiness; `phone` only checks format if non-empty.
	}
	s := strings.TrimSpace(in.Value.String())
	if s == "" {
		return nil
	}
	if !phoneRegex.MatchString(s) {
		return fmt.Errorf("invalid phone number format: %q", s)
	}
	digitCount := 0
	for _, r := range s {
		if r >= '0' && r <= '9' {
			digitCount++
		}
	}
	if digitCount < 6 || digitCount > 16 {
		return fmt.Errorf("phone number must contain between 6 and 16 digits, got %d", digitCount)
	}
	return nil
}

// nssfIDLengthRule enforces profile_setting.nssf_id_length_restriction (§3.16) — an exact
// length, tenant-configurable, not a fixed constant.
func nssfIDLengthRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil // `required` (if present) owns emptiness; this rule only checks length when non-empty.
	}
	s := strings.TrimSpace(in.Value.String())
	if s == "" {
		return nil
	}
	settings, err := tenantsettings.Load(ctx)
	if err != nil {
		return fmt.Errorf("validate NSSF ID length: %w", err)
	}
	if settings.NssfIDLengthRestriction > 0 {
		if got := len(s); got != settings.NssfIDLengthRestriction {
			return fmt.Errorf("NSSF ID must be exactly %d characters, got %d", settings.NssfIDLengthRestriction, got)
		}
	}
	return nil
}

// bankAccountRule validates bank account numbers (4-34 alphanumeric characters or hyphens).
func bankAccountRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil
	}
	s := strings.TrimSpace(in.Value.String())
	if s == "" {
		return nil
	}
	if !bankAccountRegex.MatchString(s) {
		return fmt.Errorf("invalid bank account format %q (must be 4-34 alphanumeric characters or hyphens)", s)
	}
	return nil
}

// swiftCodeRule validates standard SWIFT/BIC codes (8 or 11 alphanumeric characters).
func swiftCodeRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil
	}
	s := strings.TrimSpace(in.Value.String())
	if s == "" {
		return nil
	}
	if !swiftCodeRegex.MatchString(s) {
		return fmt.Errorf("invalid SWIFT/BIC code %q (must be 8 or 11 alphanumeric characters)", s)
	}
	return nil
}

// uuidRule validates that a field is a canonical hyphenated UUID (any version), e.g.
// "123e4567-e89b-12d3-a456-426614174000". GoFrame has no built-in "uuid" rule, so tags like
// `v:"required|uuid"` must reference this custom rule rather than the bare string.
func uuidRule(ctx context.Context, in gvalid.RuleFuncInput) error {
	if in.Value.IsEmpty() {
		return nil // `required` (if present) owns emptiness; this rule only checks format.
	}
	s := strings.TrimSpace(in.Value.String())
	if s == "" {
		return nil
	}
	if !uuidRegex.MatchString(s) {
		return fmt.Errorf("invalid UUID format: %q", s)
	}
	return nil
}


