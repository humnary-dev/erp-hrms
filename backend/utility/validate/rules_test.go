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

