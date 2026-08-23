package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
)

type PlantPayrollCurrencyGetReq struct {
	g.Meta  `path:"/plants/:id/payroll-currency" method:"get" tags:"Plant Payroll Currency" summary:"Get plant payroll currency"`
	PlantID string `json:"id" v:"required"`
}

type PlantPayrollCurrencyGetRes struct {
	ID                string  `json:"id,omitempty"`
	PlantID           string  `json:"plant_id"`
	PrimaryCurrency   string  `json:"primary_currency,omitempty"`
	SecondaryCurrency string  `json:"secondary_currency,omitempty"`
	ExchangeRate      float64 `json:"exchange_rate,omitempty"`
	ValidFrom         string  `json:"valid_from,omitempty"`
	ChangeReason      string  `json:"change_reason,omitempty"`
	CreatedAt         string  `json:"created_at,omitempty"`
}

type PlantPayrollCurrencyHistoryGetReq struct {
	g.Meta  `path:"/plants/:id/payroll-currency/history" method:"get" tags:"Plant Payroll Currency" summary:"Get plant payroll currency history"`
	PlantID string `json:"id" v:"required"`
}

type PlantPayrollCurrencyHistoryItem struct {
	ID                string  `json:"id,omitempty"`
	PlantID           string  `json:"plant_id"`
	PrimaryCurrency   string  `json:"primary_currency,omitempty"`
	SecondaryCurrency string  `json:"secondary_currency,omitempty"`
	ExchangeRate      float64 `json:"exchange_rate,omitempty"`
	ValidFrom         string  `json:"valid_from,omitempty"`
	ChangeReason      string  `json:"change_reason,omitempty"`
	CreatedAt         string  `json:"created_at,omitempty"`
	ValidTo           string  `json:"valid_to,omitempty"`
}

type PlantPayrollCurrencyHistoryGetRes struct {
	Items []PlantPayrollCurrencyHistoryItem `json:"items"`
}

type PlantPayrollCurrencyPutReq struct {
	g.Meta            `path:"/plants/:id/payroll-currency" method:"put" tags:"Plant Payroll Currency" summary:"Upsert plant payroll currency"`
	PlantID           string  `json:"id" v:"required"`
	PrimaryCurrency   string  `json:"primary_currency" v:"required|length:3,3"`
	SecondaryCurrency string  `json:"secondary_currency" v:"required|length:3,3"`
	ExchangeRate      float64 `json:"exchange_rate" v:"required|min:0.0001"`
	ValidFrom         string  `json:"valid_from" v:"required|date"`
	ChangeReason      string  `json:"change_reason"`
}

type PlantPayrollCurrencyPutRes struct {
	ID string `json:"id"`
}

// NbcRate fetches the National Bank of Cambodia's official USD/KHR rate to prefill the form
// above — it does not write anything. The actual save stays the manual, audited PUT.
type PlantPayrollCurrencyNbcRateGetReq struct {
	g.Meta  `path:"/plants/:id/payroll-currency/nbc-rate" method:"get" tags:"Plant Payroll Currency" summary:"Fetch today's NBC USD/KHR rate"`
	PlantID string `json:"id" v:"required"`
}

type PlantPayrollCurrencyNbcRateGetRes struct {
	Rate   float64 `json:"rate"`
	AsOf   string  `json:"as_of"`
	Source string  `json:"source"`
}
