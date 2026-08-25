package validate

import (
	"context"
	"testing"
	"time"

	"github.com/gogf/gf/v2/container/gvar"
	"github.com/gogf/gf/v2/util/gvalid"
)

func TestYearsBetween(t *testing.T) {
	cases := []struct {
		name string
		dob  string
		asOf string
		want int
	}{
		{"exact birthday", "2000-06-15", "2026-06-15", 26},
		{"day before birthday", "2000-06-15", "2026-06-14", 25},
		{"day after birthday", "2000-06-15", "2026-06-16", 26},
		{"same year", "2026-01-01", "2026-06-01", 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dob, err := time.Parse("2006-01-02", tc.dob)
			if err != nil {
				t.Fatal(err)
			}
			asOf, err := time.Parse("2006-01-02", tc.asOf)
			if err != nil {
				t.Fatal(err)
			}
			if got := yearsBetween(dob, asOf); got != tc.want {
				t.Fatalf("yearsBetween(%s, %s) = %d, want %d", tc.dob, tc.asOf, got, tc.want)
			}
		})
	}
}

func TestParseDate(t *testing.T) {
	if _, err := parseDate("2026-01-15"); err != nil {
		t.Fatalf("parseDate valid date: %v", err)
	}
	if _, err := parseDate("not-a-date"); err == nil {
		t.Fatal("expected an error for an invalid date")
	}
}

func TestPhoneRule(t *testing.T) {
	cases := []struct {
		input string
		valid bool
	}{
		{"", true},
		{"   ", true},
		{"0908881234", true},
		{"012 345 678", true},
		{"+855 12 345 678", true},
		{"+855-12-000001", true},
		{"(855) 12 345 678", true},
		{"023-888-999", true},
		{"123456", true},
		{"word", false},
		{"hello12345", false},
		{"123", false},
		{"+855+123456", false},
		{"12345678901234567890", false},
	}
	ctx := context.Background()
	for _, tc := range cases {
		t.Run(tc.input, func(t *testing.T) {
			in := gvalid.RuleFuncInput{
				Value: gvar.New(tc.input),
			}
			err := phoneRule(ctx, in)
			if tc.valid && err != nil {
				t.Fatalf("expected valid for %q, got error: %v", tc.input, err)
			}
			if !tc.valid && err == nil {
				t.Fatalf("expected error for invalid input %q, got nil", tc.input)
			}
		})
	}
}

func TestBankAccountRule(t *testing.T) {
	cases := []struct {
		input string
		valid bool
	}{
		{"", true},
		{"   ", true},
		{"012345678", true},
		{"000123456789", true},
		{"ABA-123456789-01", true},
		{"GB29NWBK60161331926819", true},
		{"123", false}, // too short (<4)
		{"this-is-a-very-long-bank-account-number-that-exceeds-34-characters-limit", false}, // >34
		{"12345#6789", false}, // invalid symbol
		{"12345 6789", false}, // space not allowed
	}
	ctx := context.Background()
	for _, tc := range cases {
		t.Run(tc.input, func(t *testing.T) {
			in := gvalid.RuleFuncInput{
				Value: gvar.New(tc.input),
			}
			err := bankAccountRule(ctx, in)
			if tc.valid && err != nil {
				t.Fatalf("expected valid for %q, got error: %v", tc.input, err)
			}
			if !tc.valid && err == nil {
				t.Fatalf("expected error for invalid input %q, got nil", tc.input)
			}
		})
	}
}

func TestSwiftCodeRule(t *testing.T) {
	cases := []struct {
		input string
		valid bool
	}{
		{"", true},
		{"   ", true},
		{"ABAAKHPP", true},      // 8 chars
		{"ABAAKHPPXXX", true},   // 11 chars
		{"CHASUS33", true},      // 8 chars
		{"CHASUS33XXX", true},   // 11 chars
		{"ABAA", false},         // too short (4 chars)
		{"ABAAKHPPX", false},    // 9 chars
		{"ABAAKHPPXXXX", false}, // 12 chars
		{"ABAA-KHPP", false},    // hyphen not allowed
		{"ABAA KHPP", false},    // space not allowed
	}
	ctx := context.Background()
	for _, tc := range cases {
		t.Run(tc.input, func(t *testing.T) {
			in := gvalid.RuleFuncInput{
				Value: gvar.New(tc.input),
			}
			err := swiftCodeRule(ctx, in)
			if tc.valid && err != nil {
				t.Fatalf("expected valid for %q, got error: %v", tc.input, err)
			}
			if !tc.valid && err == nil {
				t.Fatalf("expected error for invalid input %q, got nil", tc.input)
			}
		})
	}
}

func TestRulesRegistrationAndStructValidation(t *testing.T) {
	RegisterRules()
	ctx := context.Background()

	type TestDTO struct {
		Phone      string  `v:"phone"`
		AccountNo  string  `v:"required|bank-account"`
		Swift      string  `v:"swift-code"`
		Wage       float64 `v:"required|min:0"`
		Percentage float64 `v:"required|min:0|max:100"`
	}

	valid := TestDTO{
		Phone:      "+855 12 345 678",
		AccountNo:  "012345678",
		Swift:      "ABAAKHPP",
		Wage:       250.5,
		Percentage: 100,
	}
	if err := gvalid.New().Data(valid).Run(ctx); err != nil {
		t.Fatalf("expected valid struct to pass, got: %v", err)
	}

	invalidCases := []struct {
		name string
		dto  TestDTO
	}{
		{"invalid phone", TestDTO{Phone: "hello", AccountNo: "012345678", Swift: "ABAAKHPP", Wage: 100, Percentage: 50}},
		{"invalid bank account", TestDTO{Phone: "+85512345678", AccountNo: "12", Swift: "ABAAKHPP", Wage: 100, Percentage: 50}},
		{"invalid swift", TestDTO{Phone: "+85512345678", AccountNo: "012345678", Swift: "NOT_VALID_SWIFT", Wage: 100, Percentage: 50}},
		{"negative wage", TestDTO{Phone: "+85512345678", AccountNo: "012345678", Swift: "ABAAKHPP", Wage: -10, Percentage: 50}},
		{"percentage over 100", TestDTO{Phone: "+85512345678", AccountNo: "012345678", Swift: "ABAAKHPP", Wage: 100, Percentage: 150}},
		{"percentage under 0", TestDTO{Phone: "+85512345678", AccountNo: "012345678", Swift: "ABAAKHPP", Wage: 100, Percentage: -5}},
	}

	for _, tc := range invalidCases {
		t.Run(tc.name, func(t *testing.T) {
			if err := gvalid.New().Data(tc.dto).Run(ctx); err == nil {
				t.Fatalf("expected error for %s, got nil", tc.name)
			}
		})
	}
}


