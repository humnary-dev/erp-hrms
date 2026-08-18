package workforce_test

import (
	"testing"
	"time"
)

func calculateMonthsBetween(start, end time.Time) int {
	months := (end.Year()-start.Year())*12 + int(end.Month()-start.Month())
	if end.Day() < start.Day() {
		months--
	}
	if months < 0 {
		return 0
	}
	return months
}

func TestCalculateMonthsBetween(t *testing.T) {
	tests := []struct {
		name     string
		start    string
		end      string
		expected int
	}{
		{
			name:     "exactly 2 months probation",
			start:    "2026-01-01",
			end:      "2026-03-01",
			expected: 2,
		},
		{
			name:     "probation 2 months minus 1 day",
			start:    "2026-01-01",
			end:      "2026-02-28",
			expected: 1,
		},
		{
			name:     "exactly 24 months cap",
			start:    "2024-01-01",
			end:      "2026-01-01",
			expected: 24,
		},
		{
			name:     "26 months past cap",
			start:    "2023-11-01",
			end:      "2026-01-01",
			expected: 26,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s, _ := time.Parse("2006-01-02", tt.start)
			e, _ := time.Parse("2006-01-02", tt.end)
			got := calculateMonthsBetween(s, e)
			if got != tt.expected {
				t.Errorf("calculateMonthsBetween(%s, %s) = %d; want %d", tt.start, tt.end, got, tt.expected)
			}
		})
	}
}
