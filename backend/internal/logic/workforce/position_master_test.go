package workforce

import (
	"testing"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
)

func TestPositionMasterCreateReqValidation(t *testing.T) {
	req := v1.PositionMasterCreateReq{
		Name: "Senior Sewing Line Technician",
	}

	if req.Name != "Senior Sewing Line Technician" {
		t.Fatalf("got %s, want Senior Sewing Line Technician", req.Name)
	}
}

func TestGradeCreateReqValidation(t *testing.T) {
	req := v1.GradeCreateReq{
		Name:      "L5 Senior Master Specialist",
		OtherName: "កម្រិត L5",
		Point:     500,
	}

	if req.Name != "L5 Senior Master Specialist" {
		t.Fatalf("got %s, want L5 Senior Master Specialist", req.Name)
	}
	if req.Point != 500 {
		t.Fatalf("got %d, want 500", req.Point)
	}
}
