package workforce

import "github.com/gogf/gf/v2/frame/g"

type PlantChildTaxDependentGetReq struct {
	g.Meta  `path:"/plants/:id/child-tax-dependent" method:"get" tags:"Plants" summary:"Get plant child tax-dependent maximum age"`
	PlantID string `json:"id" in:"path" v:"required"`
}

type PlantChildTaxDependentGetRes struct {
	g.Meta  `mime:"application/json"`
	PlantID string `json:"plant_id"`
	MaxAge  int    `json:"max_age"`
}

type PlantChildTaxDependentPutReq struct {
	g.Meta  `path:"/plants/:id/child-tax-dependent" method:"put" tags:"Plants" summary:"Set plant child tax-dependent maximum age"`
	PlantID string `json:"id" in:"path" v:"required"`
	MaxAge  int    `json:"max_age" v:"required|between:1,99"`
}

type PlantChildTaxDependentPutRes struct {
	g.Meta  `mime:"application/json"`
	PlantID string `json:"plant_id"`
	MaxAge  int    `json:"max_age"`
}
