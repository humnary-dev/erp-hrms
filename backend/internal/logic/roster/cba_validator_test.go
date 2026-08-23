package roster_test

import (
	"testing"

	"github.com/factoryhrms/hrms-backend/internal/logic/roster"
)

func TestValidate_AllRules(t *testing.T) {
	t.Run("Valid standard assignment without violations", func(t *testing.T) {
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "06:00", EndTime: "14:00", IsNight: false, IsOff: false},
				{Date: "2026-09-02", StartTime: "06:00", EndTime: "14:00", IsNight: false, IsOff: false},
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-03",
				StartTime: "06:00",
				EndTime:   "14:00",
				IsNight:   false,
				IsOff:     false,
				OTHours:   2.0,
			},
			WeeklyOT:  4.0,
			MonthlyOT: 10.0,
		}

		v := roster.Validate(ctx)
		if len(v) != 0 {
			t.Fatalf("expected 0 violations, got %d: %+v", len(v), v)
		}
	})

	t.Run("Rule 1: Hard reject on weekly OT > 8.0h", func(t *testing.T) {
		ctx := roster.ValidationContext{
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-05",
				StartTime: "06:00",
				EndTime:   "14:00",
				OTHours:   4.0,
			},
			WeeklyOT: 5.0, // 5.0 + 4.0 = 9.0 > 8.0
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleOTWeekly || v[0].Severity != roster.SeverityHard {
			t.Fatalf("expected 1 HARD RuleOTWeekly violation, got: %+v", v)
		}
	})

	t.Run("Rule 2: Hard reject on monthly OT > 24.0h", func(t *testing.T) {
		ctx := roster.ValidationContext{
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-28",
				StartTime: "06:00",
				EndTime:   "14:00",
				OTHours:   3.0,
			},
			WeeklyOT:  2.0,
			MonthlyOT: 22.0, // 22.0 + 3.0 = 25.0 > 24.0
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleOTMonthly || v[0].Severity != roster.SeverityHard {
			t.Fatalf("expected 1 HARD RuleOTMonthly violation, got: %+v", v)
		}
	})

	t.Run("Rule 3: Hard reject on insufficient rest gap (< 11h)", func(t *testing.T) {
		// Swing shift (14:00 -> 22:00) on 2026-09-01 followed immediately by Morning shift (06:00 -> 14:00) on 2026-09-02
		// Gap: 22:00 to 06:00 = 8.0 hours < 11.0 hours
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "14:00", EndTime: "22:00", IsNight: false, IsOff: false},
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-02",
				StartTime: "06:00",
				EndTime:   "14:00",
				IsNight:   false,
				IsOff:     false,
			},
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleRestGap || v[0].Severity != roster.SeverityHard {
			t.Fatalf("expected 1 HARD RuleRestGap violation, got: %+v", v)
		}
	})

	t.Run("Rule 3: Overnight night shift rest gap calculation", func(t *testing.T) {
		// Night shift C3: 22:00 to 06:00 (next day morning)
		// Next shift: 2026-09-02 at 14:00
		// Gap: 06:00 to 14:00 = 8 hours < 11 hours -> violation
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "22:00", EndTime: "06:00", IsNight: true, IsOff: false},
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-02",
				StartTime: "14:00",
				EndTime:   "22:00",
				IsNight:   false,
				IsOff:     false,
			},
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleRestGap {
			t.Fatalf("expected 1 RuleRestGap violation for overnight shift, got: %+v", v)
		}
	})

	t.Run("Rule 4: Night streak > 5 nights produces HARD violation without override", func(t *testing.T) {
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-02", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-03", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-04", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-05", StartTime: "22:00", EndTime: "06:00", IsNight: true},
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-06",
				StartTime: "22:00",
				EndTime:   "06:00",
				IsNight:   true,
			},
			AllowNightStreakOverride: false,
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleNightStreak || v[0].Severity != roster.SeverityHard {
			t.Fatalf("expected 1 HARD RuleNightStreak violation, got: %+v", v)
		}
	})

	t.Run("Rule 4: Night streak > 5 nights produces WARNING with override flag", func(t *testing.T) {
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-02", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-03", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-04", StartTime: "22:00", EndTime: "06:00", IsNight: true},
				{Date: "2026-09-05", StartTime: "22:00", EndTime: "06:00", IsNight: true},
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-06",
				StartTime: "22:00",
				EndTime:   "06:00",
				IsNight:   true,
			},
			AllowNightStreakOverride: true,
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleNightStreak || v[0].Severity != roster.SeverityWarning {
			t.Fatalf("expected 1 WARNING RuleNightStreak violation with override, got: %+v", v)
		}
	})

	t.Run("Rule 5: Max consecutive working days > 6 produces HARD violation", func(t *testing.T) {
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-02", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-03", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-04", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-05", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-06", StartTime: "06:00", EndTime: "14:00", IsOff: false},
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-07",
				StartTime: "06:00",
				EndTime:   "14:00",
				IsOff:     false, // 7th consecutive day
			},
		}

		v := roster.Validate(ctx)
		if len(v) != 1 || v[0].RuleCode != roster.RuleMaxConsecutiveDays || v[0].Severity != roster.SeverityHard {
			t.Fatalf("expected 1 HARD RuleMaxConsecutiveDays violation, got: %+v", v)
		}
	})

	t.Run("Rule 5: Rest day (IsOff = true) breaks consecutive working streak", func(t *testing.T) {
		ctx := roster.ValidationContext{
			ExistingAssignments: []roster.ShiftAssignment{
				{Date: "2026-09-01", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-02", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-03", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-04", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-05", StartTime: "06:00", EndTime: "14:00", IsOff: false},
				{Date: "2026-09-06", StartTime: "00:00", EndTime: "00:00", IsOff: true}, // Rest day
			},
			Proposed: roster.ShiftAssignment{
				Date:      "2026-09-07",
				StartTime: "06:00",
				EndTime:   "14:00",
				IsOff:     false,
			},
		}

		v := roster.Validate(ctx)
		if len(v) != 0 {
			t.Fatalf("expected 0 violations when rest day breaks streak, got: %+v", v)
		}
	})
}
