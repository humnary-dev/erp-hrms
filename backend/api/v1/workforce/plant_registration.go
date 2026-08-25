package workforce

import (
	"github.com/gogf/gf/v2/frame/g"
	"github.com/gogf/gf/v2/net/ghttp"
)

type PlantUpdateReq struct {
	g.Meta              `path:"/plants/:id" method:"patch" tags:"Plant Registration" summary:"Update plant operational fields"`
	PlantID             string `json:"id" v:"required"`
	Code                string `json:"code" v:"required"`
	Name                string `json:"name" v:"required"`
	Address             string `json:"address"`
	Timezone            string `json:"timezone" v:"required"`
	IsActive            bool   `json:"is_active"`
	AuthorizedHeadcount int    `json:"authorized_headcount" v:"min:0"` // plant-level target capacity (top-down), 0 = not set
}

type PlantUpdateRes struct {
	ID string `json:"id"`
}

type PlantRegistrationGetReq struct {
	g.Meta  `path:"/plants/:id/registration" method:"get" tags:"Plant Registration" summary:"Get plant statutory legal registration profile"`
	PlantID string `json:"id" v:"required"`
}

type PlantRegistrationGetRes struct {
	ID                  string    `json:"id,omitempty"`
	PlantID             string    `json:"plant_id"`
	LegalName           string    `json:"legal_name"`
	NameKhmer           string    `json:"name_khmer,omitempty"`
	NameChinese         string    `json:"name_chinese,omitempty"`
	Address             string    `json:"address,omitempty"`
	AddressKhmer        string    `json:"address_khmer,omitempty"`
	LogoUrl             string    `json:"logo_url,omitempty"`
	Tin                 string    `json:"tin,omitempty"`
	RegistrationNo      string    `json:"registration_no,omitempty"`
	EnterpriseNature    string    `json:"enterprise_nature,omitempty"`
	OwnerName           string    `json:"owner_name,omitempty"`
	OwnerNationality    *RefBrief `json:"owner_nationality,omitempty"`
	OwnerSex            string    `json:"owner_sex,omitempty"`
	GeneralManagerName  string    `json:"general_manager_name,omitempty"`
	FactoryManagerName  string    `json:"factory_manager_name,omitempty"`
	AccountantName      string    `json:"accountant_name,omitempty"`
	HrManagerName       string    `json:"hr_manager_name,omitempty"`
	BookKeeperName      string    `json:"book_keeper_name,omitempty"`
	UpdatedAt           string    `json:"updated_at,omitempty"`
}

type PlantRegistrationPutReq struct {
	g.Meta             `path:"/plants/:id/registration" method:"put" tags:"Plant Registration" summary:"Upsert plant statutory legal registration profile"`
	PlantID            string `json:"id" v:"required"`
	LegalName          string `json:"legal_name" v:"required|max-length:160"`
	NameKhmer          string `json:"name_khmer" v:"max-length:160"`
	NameChinese        string `json:"name_chinese" v:"max-length:160"`
	Address            string `json:"address"`
	AddressKhmer       string `json:"address_khmer"`
	LogoUrl            string `json:"logo_url"`
	Tin                string `json:"tin" v:"max-length:30"`
	RegistrationNo     string `json:"registration_no" v:"max-length:30"`
	EnterpriseNature   string `json:"enterprise_nature" v:"max-length:120"`
	OwnerName          string `json:"owner_name" v:"max-length:120"`
	OwnerNationalityID string `json:"owner_nationality_id"`
	OwnerSex           string `json:"owner_sex" v:"in:MALE,FEMALE,OTHER"`
	GeneralManagerName string `json:"general_manager_name" v:"max-length:120"`
	FactoryManagerName string `json:"factory_manager_name" v:"max-length:120"`
	AccountantName     string `json:"accountant_name" v:"max-length:120"`
	HrManagerName      string `json:"hr_manager_name" v:"max-length:120"`
	BookKeeperName     string `json:"book_keeper_name" v:"max-length:120"`
}

type PlantRegistrationPutRes struct {
	ID string `json:"id"`
}

type PlantLogoUploadReq struct {
	g.Meta  `path:"/plants/:id/registration/logo" method:"post" tags:"Plant Registration" summary:"Upload plant logo image"`
	PlantID string      `json:"id" v:"required"`
	File    *ghttp.UploadFile `json:"file" v:"required"`
}

type PlantLogoUploadRes struct {
	LogoUrl string `json:"logo_url"`
}

type PlantLogoGetReq struct {
	g.Meta  `path:"/plants/:id/registration/logo" method:"get" tags:"Plant Registration" summary:"Get presigned plant logo download URL"`
	PlantID string `json:"id" v:"required"`
}

type PlantLogoGetRes struct {
	Url       string `json:"url"`
	ExpiresAt string `json:"expires_at"`
}
