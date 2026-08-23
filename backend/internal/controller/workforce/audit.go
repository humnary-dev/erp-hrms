package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type AuditController struct{}

func NewAuditController() *AuditController {
	return &AuditController{}
}

func (c *AuditController) EmployeeAuditLog(ctx context.Context, req *v1.EmployeeAuditLogReq) (*v1.EmployeeAuditLogRes, error) {
	return service.Audit().EmployeeAuditLog(ctx, req)
}

func (c *AuditController) GlobalAuditLog(ctx context.Context, req *v1.GlobalAuditLogReq) (*v1.GlobalAuditLogRes, error) {
	return service.Audit().GlobalAuditLog(ctx, req)
}
