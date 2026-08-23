package dbkit

import (
	"strings"

	"github.com/gogf/gf/v2/database/gdb"
)

// ListParams is the shared `page`/`page_size`/`sort`/`search`/`fields` request shape every §4.3
// list endpoint uses. Controllers decode these straight from query params; this file is the one
// place that turns them into a *gdb.Model, so no list endpoint reimplements paging/sorting/search.
type ListParams struct {
	Page     int    // 1-based; <1 normalizes to 1
	PageSize int    // normalizes into [1, ListOptions.MaxPageSize]
	Sort     string // comma-separated column list; a leading "-" means DESC, e.g. "-created_at,full_name"
	Search   string // free-text term, matched (ILIKE) across ListOptions.SearchColumns
	Fields   string // comma-separated response field whitelist; empty = all of ListOptions.AllowedFields
	// SearchExact is an optional precomputed value (e.g. a deterministic lookup hash) OR'd via exact
	// equality against ListOptions.ExactMatchColumns, for columns an ILIKE can never match — e.g. an
	// envelope-encrypted column whose ciphertext changes on every write. Callers derive this from
	// Search themselves (dbkit deliberately has no dependency on utility/crypto); leave empty to skip.
	SearchExact string
}

// ListOptions is endpoint-specific configuration: which columns are actually safe to sort/search/
// project on. Column names here are trusted literals from Go source, never user input — that's
// what makes it safe to interpolate them directly into ORDER BY/SELECT, unlike the values in
// ListParams which always travel as bound query args.
type ListOptions struct {
	SearchColumns []string
	// ExactMatchColumns are additional columns OR'd into the same search clause as SearchColumns,
	// compared with `= ListParams.SearchExact` instead of `ILIKE`. See ListParams.SearchExact's doc.
	ExactMatchColumns []string
	SortWhitelist     []string
	DefaultSort       string // used when Sort is empty or contains no whitelisted column, e.g. "created_at desc"
	AllowedFields     []string
	MaxPageSize       int // 0 defaults to 100
}

func contains(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

// normalize clamps paging and falls back sort/fields to safe defaults.
func (p ListParams) normalize(opts ListOptions) ListParams {
	if p.Page < 1 {
		p.Page = 1
	}
	maxSize := opts.MaxPageSize
	if maxSize <= 0 {
		maxSize = 100
	}
	if p.PageSize < 1 {
		p.PageSize = 20
	}
	if p.PageSize > maxSize {
		p.PageSize = maxSize
	}
	return p
}

// orderExpr builds a validated "col ASC, col2 DESC" expression from Sort, dropping any column not
// in SortWhitelist (rather than erroring — an unknown sort key degrading to "ignored" is friendlier
// for a list endpoint than a 400 on a typo'd query param). Falls back to DefaultSort if nothing
// usable remains.
func (p ListParams) orderExpr(opts ListOptions) string {
	var clauses []string
	for _, tok := range strings.Split(p.Sort, ",") {
		tok = strings.TrimSpace(tok)
		if tok == "" {
			continue
		}
		dir := "ASC"
		if strings.HasPrefix(tok, "-") {
			dir = "DESC"
			tok = tok[1:]
		}
		if !contains(opts.SortWhitelist, tok) {
			continue
		}
		clauses = append(clauses, tok+" "+dir)
	}
	if len(clauses) == 0 {
		return opts.DefaultSort
	}
	return strings.Join(clauses, ", ")
}

// fieldList resolves which columns to SELECT: the requested whitelist-filtered subset, or every
// AllowedFields column if Fields was empty or resolved to nothing valid.
func (p ListParams) fieldList(opts ListOptions) []string {
	var fields []string
	for _, tok := range strings.Split(p.Fields, ",") {
		tok = strings.TrimSpace(tok)
		if tok == "" {
			continue
		}
		if contains(opts.AllowedFields, tok) {
			fields = append(fields, tok)
		}
	}
	if len(fields) == 0 {
		return opts.AllowedFields
	}
	return fields
}

// Lister is the fluent surface list-endpoint logic code drives: Build once per request, then call
// Count (before paging is applied) and List (with search/sort/fields/paging all applied).
type Lister struct {
	params ListParams
	opts   ListOptions
}

func NewLister(params ListParams, opts ListOptions) *Lister {
	return &Lister{params: params.normalize(opts), opts: opts}
}

// filtered returns m with only the search condition applied — the shared base for both the count
// query and the page query, since the total must reflect the same filter the page is drawn from.
func (l *Lister) filtered(m *gdb.Model) *gdb.Model {
	if l.params.Search == "" {
		return m
	}
	var (
		clauses []string
		args    []any
	)
	for _, col := range l.opts.SearchColumns {
		clauses = append(clauses, col+" ILIKE ?")
		args = append(args, "%"+l.params.Search+"%")
	}
	if l.params.SearchExact != "" {
		for _, col := range l.opts.ExactMatchColumns {
			clauses = append(clauses, col+" = ?")
			args = append(args, l.params.SearchExact)
		}
	}
	if len(clauses) == 0 {
		return m
	}
	return m.Where("("+strings.Join(clauses, " OR ")+")", args...)
}

// Count returns m with search filters applied, ready for a .Count() call — no ordering, paging, or
// field projection, since none of those affect a row count.
func (l *Lister) Count(m *gdb.Model) *gdb.Model {
	return l.filtered(m)
}

// List returns m with search, sort, field projection, and paging all applied, ready for an
// .All()/.Scan() call.
func (l *Lister) List(m *gdb.Model) *gdb.Model {
	m = l.filtered(m)
	m = m.Fields(toAnySlice(l.params.fieldList(l.opts))...)
	if order := l.params.orderExpr(l.opts); order != "" {
		m = m.Order(order)
	}
	return m.Page(l.params.Page, l.params.PageSize)
}

func toAnySlice(ss []string) []any {
	out := make([]any, len(ss))
	for i, s := range ss {
		out[i] = s
	}
	return out
}
