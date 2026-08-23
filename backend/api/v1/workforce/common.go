// Package workforce holds request/response DTOs for the §4 WORKFORCE API CONTRACT surface —
// one file per §4.2 endpoint group, this file for shapes shared across more than one group.
package workforce

// RefBrief is the {id, name[, code]} shape §4.4's response uses for every expanded foreign-key
// reference (department, plant, line, shift, grade, employment_contract, ...) — one shape reused
// everywhere rather than a bespoke struct per relation.
type RefBrief struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Code      string `json:"code,omitempty"`
	OtherName string `json:"other_name,omitempty"`
	Point     int    `json:"point,omitempty"`
}

// PageMeta is §4.4's "meta" block, produced by internal/dbkit.Lister-driven list endpoints.
type PageMeta struct {
	Page       int `json:"page"`
	PageSize   int `json:"page_size"`
	Total      int `json:"total"`
	TotalPages int `json:"total_pages"`
}

func NewPageMeta(page, pageSize, total int) PageMeta {
	totalPages := total / pageSize
	if total%pageSize != 0 {
		totalPages++
	}
	return PageMeta{Page: page, PageSize: pageSize, Total: total, TotalPages: totalPages}
}

// ListQuery is the §4.3 page/page_size/sort/search/fields query-param shape, embedded into every
// list endpoint's request DTO so it's declared once instead of retyped per endpoint.
type ListQuery struct {
	Page     int    `json:"page" in:"query" d:"1"`
	PageSize int    `json:"page_size" in:"query" d:"50"`
	Sort     string `json:"sort" in:"query"`
	Search   string `json:"search" in:"query"`
	Fields   string `json:"fields" in:"query"`
}
