package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
)

type PlantTransportationAllowanceGetReq struct {
	g.Meta  `path:"/plants/:id/transportation-allowance" method:"get" tags:"Plant Transportation Allowance" summary:"Get plant transportation allowance"`
	PlantID string `json:"id" v:"required"`
}

type PlantTransportationAllowanceGetRes struct {
	ID                        string  `json:"id,omitempty"`
	PlantID                   string  `json:"plant_id"`
	TransportationAmount      float64 `json:"transportation_amount,omitempty"`
	NormalWorkingDayThreshold int     `json:"normal_working_day_threshold,omitempty"`
	ValidFrom                 string  `json:"valid_from,omitempty"`
	ChangeReason              string  `json:"change_reason,omitempty"`
	CreatedAt                 string  `json:"created_at,omitempty"`
}

type PlantTransportationAllowanceHistoryGetReq struct {
	g.Meta  `path:"/plants/:id/transportation-allowance/history" method:"get" tags:"Plant Transportation Allowance" summary:"Get plant transportation allowance history"`
	PlantID string `json:"id" v:"required"`
}

type PlantTransportationAllowanceHistoryItem struct {
	ID                        string  `json:"id,omitempty"`
	PlantID                   string  `json:"plant_id"`
	TransportationAmount      float64 `json:"transportation_amount,omitempty"`
	NormalWorkingDayThreshold int     `json:"normal_working_day_threshold,omitempty"`
	ValidFrom                 string  `json:"valid_from,omitempty"`
	ChangeReason              string  `json:"change_reason,omitempty"`
	CreatedAt                 string  `json:"created_at,omitempty"`
	ValidTo                   string  `json:"valid_to,omitempty"`
}

type PlantTransportationAllowanceHistoryGetRes struct {
	Items []PlantTransportationAllowanceHistoryItem `json:"items"`
}

type PlantTransportationAllowancePutReq struct {
	g.Meta                    `path:"/plants/:id/transportation-allowance" method:"put" tags:"Plant Transportation Allowance" summary:"Upsert plant transportation allowance"`
	PlantID                   string  `json:"id" v:"required"`
	TransportationAmount      float64 `json:"transportation_amount" v:"required|min:0"`
	NormalWorkingDayThreshold int     `json:"normal_working_day_threshold" v:"min:0"`
	ValidFrom                 string  `json:"valid_from" v:"required|date"`
	ChangeReason              string  `json:"change_reason"`
}

type PlantTransportationAllowancePutRes struct {
	ID string `json:"id"`
}
