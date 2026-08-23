package roster

import (
	"fmt"
	"sort"
	"time"
)

// CBA Constraint Rule Codes
const (
	RuleOTWeekly           = "CONSTRAINT_OT_WEEKLY"
	RuleOTMonthly          = "CONSTRAINT_OT_MONTHLY"
	RuleRestGap            = "CONSTRAINT_REST_GAP"
	RuleNightStreak        = "CONSTRAINT_NIGHT_STREAK"
	RuleMaxConsecutiveDays = "CONSTRAINT_MAX_CONSECUTIVE"
)

// Violation Severities
const (
	SeverityHard    = "HARD"
	SeverityWarning = "WARNING"
)

// ShiftAssignment represents a single planned or proposed shift segment.
type ShiftAssignment struct {
	Date      string  // Format: "YYYY-MM-DD"
	StartTime string  // Format: "HH:MM", e.g. "06:00", "22:00"
	EndTime   string  // Format: "HH:MM", e.g. "14:00", "06:00"
	IsNight   bool    // True if shift is night shift (e.g., C3 or night differential)
	IsOff     bool    // True if rest day / OFF / leave
	OTHours   float64 // Pre-authorized overtime hours
}

// ValidationContext contains data needed to validate CBA rules for an employee.
type ValidationContext struct {
	ExistingAssignments     []ShiftAssignment
	Proposed                ShiftAssignment
	WeeklyOT                float64
	MonthlyOT               float64
	AllowNightStreakOverride bool
}

// Violation describes a failed CBA rule constraint.
type Violation struct {
	RuleCode string `json:"rule_code"`
	Severity string `json:"severity"` // "HARD" or "WARNING"
	Message  string `json:"message"`
}

// parseShiftInterval parses date and start/end time into absolute start/end time.Time instances,
// correctly handling overnight shifts where EndTime < StartTime (e.g. 22:00 -> 06:00 next day).
func parseShiftInterval(dateStr, startStr, endStr string) (time.Time, time.Time, error) {
	const layout = "2006-01-02 15:04"
	if startStr == "" || endStr == "" {
		d, err := time.Parse("2006-01-02", dateStr)
		return d, d, err
	}

	start, err := time.Parse(layout, dateStr+" "+startStr)
	if err != nil {
		return time.Time{}, time.Time{}, fmt.Errorf("invalid start time %s %s: %w", dateStr, startStr, err)
	}

	end, err := time.Parse(layout, dateStr+" "+endStr)
	if err != nil {
		return time.Time{}, time.Time{}, fmt.Errorf("invalid end time %s %s: %w", dateStr, endStr, err)
	}

	// If end time is earlier than or equal to start time, it crosses into the next calendar day
	if !end.After(start) {
		end = end.Add(24 * time.Hour)
	}

	return start, end, nil
}

// Validate evaluates all 5 CBA manufacturing constraints against the proposed shift assignment.
func Validate(ctx ValidationContext) []Violation {
	var violations []Violation
	proposed := ctx.Proposed

	// 1. RuleOTWeekly: Max 8.0 hours/week
	if proposed.OTHours > 0 && (ctx.WeeklyOT+proposed.OTHours) > 8.0 {
		violations = append(violations, Violation{
			RuleCode: RuleOTWeekly,
			Severity: SeverityHard,
			Message:  fmt.Sprintf("Weekly overtime limit (8.0h) exceeded: current %.2fh + proposed %.2fh = %.2fh", ctx.WeeklyOT, proposed.OTHours, ctx.WeeklyOT+proposed.OTHours),
		})
	}

	// 2. RuleOTMonthly: Max 24.0 hours/month
	if proposed.OTHours > 0 && (ctx.MonthlyOT+proposed.OTHours) > 24.0 {
		violations = append(violations, Violation{
			RuleCode: RuleOTMonthly,
			Severity: SeverityHard,
			Message:  fmt.Sprintf("Monthly overtime limit (24.0h) exceeded: current %.2fh + proposed %.2fh = %.2fh", ctx.MonthlyOT, proposed.OTHours, ctx.MonthlyOT+proposed.OTHours),
		})
	}

	// Merge existing assignments and proposed shift, then sort chronologically
	all := make([]ShiftAssignment, 0, len(ctx.ExistingAssignments)+1)
	for _, a := range ctx.ExistingAssignments {
		if a.Date != proposed.Date { // replace existing on same date if updating
			all = append(all, a)
		}
	}
	all = append(all, proposed)

	sort.Slice(all, func(i, j int) bool {
		if all[i].Date != all[j].Date {
			return all[i].Date < all[j].Date
		}
		return all[i].StartTime < all[j].StartTime
	})

	// Find the index of the proposed shift in the sorted sequence
	propIdx := -1
	for i, a := range all {
		if a.Date == proposed.Date && a.StartTime == proposed.StartTime {
			propIdx = i
			break
		}
	}

	// 3. RuleRestGap: Min 11.0 hours between consecutive shifts
	if !proposed.IsOff && propIdx >= 0 {
		propStart, propEnd, err := parseShiftInterval(proposed.Date, proposed.StartTime, proposed.EndTime)
		if err == nil {
			// Check gap from previous non-off shift
			for i := propIdx - 1; i >= 0; i-- {
				prev := all[i]
				if prev.IsOff {
					continue
				}
				_, prevEnd, pErr := parseShiftInterval(prev.Date, prev.StartTime, prev.EndTime)
				if pErr == nil {
					gap := propStart.Sub(prevEnd).Hours()
					if gap < 11.0 {
						violations = append(violations, Violation{
							RuleCode: RuleRestGap,
							Severity: SeverityHard,
							Message:  fmt.Sprintf("Rest gap between shift on %s (ends %s) and %s (starts %s) is only %.1fh (minimum required: 11.0h)", prev.Date, prev.EndTime, proposed.Date, proposed.StartTime, gap),
						})
					}
				}
				break // only check immediately preceding non-off shift
			}

			// Check gap to next non-off shift
			for i := propIdx + 1; i < len(all); i++ {
				next := all[i]
				if next.IsOff {
					continue
				}
				nextStart, _, nErr := parseShiftInterval(next.Date, next.StartTime, next.EndTime)
				if nErr == nil {
					gap := nextStart.Sub(propEnd).Hours()
					if gap < 11.0 {
						violations = append(violations, Violation{
							RuleCode: RuleRestGap,
							Severity: SeverityHard,
							Message:  fmt.Sprintf("Rest gap between shift on %s (ends %s) and next shift on %s (starts %s) is only %.1fh (minimum required: 11.0h)", proposed.Date, proposed.EndTime, next.Date, next.StartTime, gap),
						})
					}
				}
				break // only check immediately following non-off shift
			}
		}
	}

	// 4. RuleNightStreak: Max 5 consecutive night shifts
	if proposed.IsNight {
		consecutiveNights := 0
		maxNightStreak := 0
		for _, a := range all {
			if a.IsNight && !a.IsOff {
				consecutiveNights++
				if consecutiveNights > maxNightStreak {
					maxNightStreak = consecutiveNights
				}
			} else {
				consecutiveNights = 0
			}
		}

		if maxNightStreak > 5 {
			severity := SeverityHard
			if ctx.AllowNightStreakOverride {
				severity = SeverityWarning
			}
			violations = append(violations, Violation{
				RuleCode: RuleNightStreak,
				Severity: severity,
				Message:  fmt.Sprintf("Consecutive night shifts reach %d nights (maximum allowed without override: 5 nights)", maxNightStreak),
			})
		}
	}

	// 5. RuleMaxConsecutiveDays: Max 6 consecutive working days without a rest day
	if !proposed.IsOff {
		consecutiveWorking := 0
		maxWorkingStreak := 0
		for _, a := range all {
			if !a.IsOff {
				consecutiveWorking++
				if consecutiveWorking > maxWorkingStreak {
					maxWorkingStreak = consecutiveWorking
				}
			} else {
				consecutiveWorking = 0
			}
		}

		if maxWorkingStreak > 6 {
			violations = append(violations, Violation{
				RuleCode: RuleMaxConsecutiveDays,
				Severity: SeverityHard,
				Message:  fmt.Sprintf("Consecutive working days reach %d days (maximum allowed before rest day: 6 days)", maxWorkingStreak),
			})
		}
	}

	return violations
}
