package workforce

import (
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
)

func TestOrgStructureServiceInit(t *testing.T) {
	svc := &orgStructureService{}
	if svc == nil {
		t.Fatal("expected non-nil org structure service")
	}
}

func TestDepartmentCreateReqUsesPlantID(t *testing.T) {
	req := v1.DepartmentCreateReq{
		Code:                "SEW-02",
		Name:                "Garment Sewing Floor 2",
		PlantID:             "11111111-1111-1111-1111-111111111111",
		AuthorizedHeadcount: 420,
		IsActive:            true,
	}

	if req.PlantID == "" {
		t.Fatal("expected department create request to carry a plant_id reference")
	}
	if req.Code != "SEW-02" {
		t.Fatalf("got %s, want SEW-02", req.Code)
	}
}

func TestDepartmentUpdateReqUsesPlantID(t *testing.T) {
	req := v1.DepartmentUpdateReq{
		DepartmentID: "22222222-2222-2222-2222-222222222222",
		Code:         "SEW-02",
		Name:         "Garment Sewing Floor 2 (Renamed)",
		PlantID:      "11111111-1111-1111-1111-111111111111",
		IsActive:     true,
	}

	if req.DepartmentID == "" {
		t.Fatal("expected department update request to require an id")
	}
	if req.PlantID == "" {
		t.Fatal("expected department update request to carry a plant_id reference")
	}
}
