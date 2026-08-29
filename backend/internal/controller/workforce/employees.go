// Package workforce is the HTTP controller layer for the §4 WORKFORCE API CONTRACT — thin adapters
// onto service.EmployeeRegistry()/etc., no business logic. One controller struct per §4.2 group.
package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type EmployeeRegistryController struct{}

func NewEmployeeRegistryController() *EmployeeRegistryController {
	return &EmployeeRegistryController{}
}

func (c *EmployeeRegistryController) List(ctx context.Context, req *v1.EmployeeListReq) (*v1.EmployeeListRes, error) {
	return service.EmployeeRegistry().List(ctx, req)
}

func (c *EmployeeRegistryController) Create(ctx context.Context, req *v1.EmployeeCreateReq) (*v1.EmployeeCreateRes, error) {
	return service.EmployeeRegistry().Create(ctx, req)
}

func (c *EmployeeRegistryController) NextCodePreview(ctx context.Context, req *v1.EmployeeNextCodePreviewReq) (*v1.EmployeeNextCodePreviewRes, error) {
	return service.EmployeeRegistry().NextCodePreview(ctx, req)
}

func (c *EmployeeRegistryController) Get(ctx context.Context, req *v1.EmployeeGetReq) (*v1.EmployeeGetRes, error) {
	return service.EmployeeRegistry().Get(ctx, req)
}

func (c *EmployeeRegistryController) Patch(ctx context.Context, req *v1.EmployeePatchReq) (*v1.EmployeePatchRes, error) {
	return service.EmployeeRegistry().Patch(ctx, req)
}

func (c *EmployeeRegistryController) PatchNationalID(ctx context.Context, req *v1.EmployeeNationalIDPatchReq) (*v1.EmployeeNationalIDPatchRes, error) {
	return service.EmployeeRegistry().PatchNationalID(ctx, req)
}

func (c *EmployeeRegistryController) Terminate(ctx context.Context, req *v1.EmployeeTerminateReq) (*v1.EmployeeTerminateRes, error) {
	return service.EmployeeRegistry().Terminate(ctx, req)
}

func (c *EmployeeRegistryController) Reinstate(ctx context.Context, req *v1.EmployeeReinstateReq) (*v1.EmployeeReinstateRes, error) {
	return service.EmployeeRegistry().Reinstate(ctx, req)
}

func (c *EmployeeRegistryController) TerminationList(ctx context.Context, req *v1.TerminationListReq) (*v1.TerminationListRes, error) {
	return service.EmployeeRegistry().TerminationList(ctx, req)
}

func (c *EmployeeRegistryController) TerminationExport(ctx context.Context, req *v1.TerminationExportReq) (*v1.TerminationExportRes, error) {
	return service.EmployeeRegistry().TerminationExport(ctx, req)
}

func (c *EmployeeRegistryController) TerminationReport(ctx context.Context, req *v1.TerminationReportReq) (*v1.TerminationReportRes, error) {
	return service.EmployeeRegistry().TerminationReport(ctx, req)
}

func (c *EmployeeRegistryController) TransferList(ctx context.Context, req *v1.TransferListReq) (*v1.TransferListRes, error) {
	return service.EmployeeRegistry().TransferList(ctx, req)
}

func (c *EmployeeRegistryController) TransferExport(ctx context.Context, req *v1.TransferExportReq) (*v1.TransferExportRes, error) {
	return service.EmployeeRegistry().TransferExport(ctx, req)
}

func (c *EmployeeRegistryController) TransferReport(ctx context.Context, req *v1.TransferReportReq) (*v1.TransferReportRes, error) {
	return service.EmployeeRegistry().TransferReport(ctx, req)
}

func (c *EmployeeRegistryController) BulkImportCreate(ctx context.Context, req *v1.BulkImportCreateReq) (*v1.BulkImportCreateRes, error) {
	return service.EmployeeRegistry().BulkImportCreate(ctx, req)
}

func (c *EmployeeRegistryController) BulkImportStatus(ctx context.Context, req *v1.BulkImportStatusReq) (*v1.BulkImportStatusRes, error) {
	return service.EmployeeRegistry().BulkImportStatus(ctx, req)
}

func (c *EmployeeRegistryController) DuplicateList(ctx context.Context, req *v1.DuplicateListReq) (*v1.DuplicateListRes, error) {
	return service.EmployeeRegistry().DuplicateList(ctx, req)
}

func (c *EmployeeRegistryController) DuplicateResolve(ctx context.Context, req *v1.DuplicateResolveReq) (*v1.DuplicateResolveRes, error) {
	return service.EmployeeRegistry().DuplicateResolve(ctx, req)
}

func (c *EmployeeRegistryController) Export(ctx context.Context, req *v1.EmployeeExportReq) (*v1.EmployeeExportRes, error) {
	return service.EmployeeRegistry().Export(ctx, req)
}

func (c *EmployeeRegistryController) IDCardPrint(ctx context.Context, req *v1.EmployeeIDCardPrintReq) (*v1.EmployeeIDCardPrintRes, error) {
	return service.EmployeeRegistry().IDCardPrint(ctx, req)
}

func (c *EmployeeRegistryController) LaborMinistryCertificationPrint(ctx context.Context, req *v1.LaborMinistryCertificationPrintReq) (*v1.LaborMinistryCertificationPrintRes, error) {
	return service.EmployeeRegistry().LaborMinistryCertificationPrint(ctx, req)
}

func (c *EmployeeRegistryController) NssfFormPrint(ctx context.Context, req *v1.NssfFormPrintReq) (*v1.NssfFormPrintRes, error) {
	return service.EmployeeRegistry().NssfFormPrint(ctx, req)
}

func (c *EmployeeRegistryController) PIIErase(ctx context.Context, req *v1.EmployeePIIEraseReq) (*v1.EmployeePIIEraseRes, error) {
	return service.EmployeeRegistry().PIIErase(ctx, req)
}

func (c *EmployeeRegistryController) BiometricEnroll(ctx context.Context, req *v1.BiometricEnrollmentReq) (*v1.BiometricEnrollmentRes, error) {
	return service.EmployeeRegistry().BiometricEnroll(ctx, req)
}

func (c *EmployeeRegistryController) BiometricDeviceList(ctx context.Context, req *v1.BiometricDeviceListReq) (*v1.BiometricDeviceListRes, error) {
	return service.EmployeeRegistry().BiometricDeviceList(ctx, req)
}

func (c *EmployeeRegistryController) UploadPhoto(ctx context.Context, req *v1.EmployeePhotoUploadReq) (*v1.EmployeePhotoUploadRes, error) {
	return service.EmployeeRegistry().UploadPhoto(ctx, req)
}

func (c *EmployeeRegistryController) GetPhoto(ctx context.Context, req *v1.EmployeePhotoReq) (*v1.EmployeePhotoRes, error) {
	return service.EmployeeRegistry().GetPhoto(ctx, req)
}

func (c *EmployeeRegistryController) NationalityList(ctx context.Context, req *v1.NationalityListReq) (*v1.NationalityListRes, error) {
	return service.EmployeeRegistry().NationalityList(ctx, req)
}
