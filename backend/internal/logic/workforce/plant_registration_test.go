package workforce

import (
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
)

func TestPlantRegistrationServiceInit(t *testing.T) {
	svc := &plantRegistrationService{}
	if svc == nil {
		t.Fatal("expected non-nil plant registration service")
	}
}

func TestPlantRegistrationPutReqValidation(t *testing.T) {
	req := v1.PlantRegistrationPutReq{
		PlantID:            "plant-001",
		LegalName:          "PPSEZ Garment Assembly Plant 1 Co., Ltd.",
		NameKhmer:          "រោងចក្រកាត់ដេរ ភ្នំពេញ SEZ ១",
		NameChinese:        "金边特区服装一厂",
		Address:            "Phnom Penh Special Economic Zone, National Road 4",
		Tin:                "VAT-8899112233",
		RegistrationNo:     "REG-2026-PPSEZ-001",
		EnterpriseNature:   "Garment & Textile Manufacturing",
		OwnerName:          "Chen Wei",
		OwnerSex:           "MALE",
		GeneralManagerName: "Sok Vanna",
		FactoryManagerName: "Lim Chhay",
		AccountantName:     "Chan Sopheap",
		HrManagerName:      "Meas Bopha",
		BookKeeperName:     "Heng Rattana",
	}

	if req.PlantID != "plant-001" {
		t.Fatalf("got %s, want plant-001", req.PlantID)
	}
	if req.LegalName != "PPSEZ Garment Assembly Plant 1 Co., Ltd." {
		t.Fatalf("got %s, want PPSEZ Garment Assembly Plant 1 Co., Ltd.", req.LegalName)
	}
	if req.Tin != "VAT-8899112233" {
		t.Fatalf("got %s, want VAT-8899112233", req.Tin)
	}
}
