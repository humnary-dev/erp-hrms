package workforce

import "github.com/gogf/gf/v2/frame/g"

type UserTableSettingItem struct {
	TableKey       string   `json:"table_key"`
	VisibleColumns []string `json:"visible_columns"`
	HiddenColumns  []string `json:"hidden_columns"`
	ColumnOrder    []string `json:"column_order"`
	PageSize       int      `json:"page_size"`
	UpdatedAt      string   `json:"updated_at,omitempty"`
}

type UserTableSettingGetReq struct {
	g.Meta   `path:"/user-settings/table-columns" method:"get" tags:"User Settings" summary:"Get user table column visibility preferences"`
	TableKey string `json:"table_key" v:"required"`
}

type UserTableSettingGetRes struct {
	g.Meta `mime:"application/json"`
	Data   *UserTableSettingItem `json:"data"`
}

type UserTableSettingPutReq struct {
	g.Meta         `path:"/user-settings/table-columns" method:"put" tags:"User Settings" summary:"Save user table column visibility preferences"`
	TableKey       string   `json:"table_key" v:"required"`
	VisibleColumns []string `json:"visible_columns"`
	HiddenColumns  []string `json:"hidden_columns"`
	ColumnOrder    []string `json:"column_order"`
	PageSize       int      `json:"page_size"`
}

type UserTableSettingPutRes struct {
	g.Meta `mime:"application/json"`
	Data   *UserTableSettingItem `json:"data"`
}

type UserTableSettingDeleteReq struct {
	g.Meta   `path:"/user-settings/table-columns" method:"delete" tags:"User Settings" summary:"Reset user table column visibility preferences to default"`
	TableKey string `json:"table_key" v:"required"`
}

type UserTableSettingDeleteRes struct {
	Success bool `json:"success"`
}
