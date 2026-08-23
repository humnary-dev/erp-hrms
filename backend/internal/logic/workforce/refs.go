package workforce

import (
	"context"
	"fmt"

	"github.com/factoryhrms/hrms-backend/internal/dbkit"
)

// RefBrief mirrors api/v1/workforce.RefBrief without importing the api package from logic
// (logic must not depend on the HTTP DTO layer — controllers map this to the DTO shape).
type RefBrief struct {
	ID        string
	Name      string
	Code      string
	OtherName string
	Point     int
}

// LookupRefs batch-fetches {id, name[, code, other_name, point]} for every id in ids from table, returning a map for
// O(1) assembly into list-response rows. Used instead of a multi-way SQL JOIN per list endpoint —
// simpler to get right across 6+ reference tables (departments, plants, production_lines,
// tbl_shift, tbl_grade, tbl_employment_contract, tbl_position, ...) at the cost of one extra query
// per distinct reference table per request, which is a fine trade at this module's scale (an HR
// registry, not a high-QPS path). nameCol/codeCol let callers point at each table's actual column
// names (e.g. tbl_grade and tbl_position have no "code" column, only "name").
func LookupRefs(ctx context.Context, table string, nameCol, codeCol string, ids []string) (map[string]RefBrief, error) {
	out := make(map[string]RefBrief, len(ids))
	uniqueIDs := dedupeNonEmpty(ids)
	if len(uniqueIDs) == 0 {
		return out, nil
	}

	fields := []string{"id", nameCol + " AS name"}
	if codeCol != "" {
		fields = append(fields, codeCol+" AS code")
	}
	if table == "tbl_employment_contract" || table == "tbl_grade" || table == "tbl_position" || table == "tbl_skill" {
		fields = append(fields, "other_name")
	}
	if table == "tbl_grade" {
		fields = append(fields, "point")
	}

	fieldArgs := make([]any, len(fields))
	for i, f := range fields {
		fieldArgs[i] = f
	}
	rows, err := dbkit.Model(ctx, table).
		Fields(fieldArgs...).
		WhereIn("id", uniqueIDs).
		All()
	if err != nil {
		return nil, fmt.Errorf("refs: load %s: %w", table, err)
	}

	for _, row := range rows {
		out[row["id"].String()] = RefBrief{
			ID:        row["id"].String(),
			Name:      row["name"].String(),
			Code:      row["code"].String(),
			OtherName: row["other_name"].String(),
			Point:     row["point"].Int(),
		}
	}
	return out, nil
}

func dedupeNonEmpty(ids []string) []string {
	seen := make(map[string]bool, len(ids))
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		if id == "" || seen[id] {
			continue
		}
		seen[id] = true
		out = append(out, id)
	}
	return out
}
