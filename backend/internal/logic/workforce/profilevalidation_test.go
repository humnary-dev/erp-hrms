package workforce

import (
	"testing"
	"time"
)

func TestAddMonthsClamped(t *testing.T) {
	cases := []struct {
		name   string
		from   time.Time
		months int
		want   time.Time
	}{
		{"simple", date(2026, 1, 15), 1, date(2026, 2, 15)},
		{"overflow clamps to Feb 28 (non-leap)", date(2026, 1, 31), 1, date(2026, 2, 28)},
		{"overflow clamps to Feb 29 (leap)", date(2028, 1, 31), 1, date(2028, 2, 29)},
		{"year rollover", date(2026, 12, 15), 2, date(2027, 2, 15)},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := addMonthsClamped(tc.from, tc.months)
			if !got.Equal(tc.want) {
				t.Fatalf("addMonthsClamped(%v, %d) = %v, want %v", tc.from, tc.months, got, tc.want)
			}
		})
	}
}

func TestLastDayOfMonth(t *testing.T) {
	if got := lastDayOfMonth(date(2026, 2, 5)); got.Day() != 28 {
		t.Fatalf("Feb 2026 last day = %d, want 28", got.Day())
	}
	if got := lastDayOfMonth(date(2028, 2, 5)); got.Day() != 29 {
		t.Fatalf("Feb 2028 (leap) last day = %d, want 29", got.Day())
	}
}

func date(y int, m time.Month, d int) time.Time {
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}
