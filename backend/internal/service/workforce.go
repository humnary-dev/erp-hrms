// Package service defines the interfaces internal/controller/workforce depends on — one interface
// per §4.2 endpoint group, each implemented by internal/logic/workforce and registered from an
// init() there, same pattern as ISystem/System() in system.go.
package service

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
)

type IEmployeeRegistry interface {
	List(ctx context.Context, req *v1.EmployeeListReq) (*v1.EmployeeListRes, error)
	Create(ctx context.Context, req *v1.EmployeeCreateReq) (*v1.EmployeeCreateRes, error)
	NextCodePreview(ctx context.Context, req *v1.EmployeeNextCodePreviewReq) (*v1.EmployeeNextCodePreviewRes, error)
	Get(ctx context.Context, req *v1.EmployeeGetReq) (*v1.EmployeeGetRes, error)
	Patch(ctx context.Context, req *v1.EmployeePatchReq) (*v1.EmployeePatchRes, error)
	PatchNationalID(ctx context.Context, req *v1.EmployeeNationalIDPatchReq) (*v1.EmployeeNationalIDPatchRes, error)
	Terminate(ctx context.Context, req *v1.EmployeeTerminateReq) (*v1.EmployeeTerminateRes, error)
	Reinstate(ctx context.Context, req *v1.EmployeeReinstateReq) (*v1.EmployeeReinstateRes, error)
	TerminationList(ctx context.Context, req *v1.TerminationListReq) (*v1.TerminationListRes, error)
	TerminationExport(ctx context.Context, req *v1.TerminationExportReq) (*v1.TerminationExportRes, error)
	TerminationReport(ctx context.Context, req *v1.TerminationReportReq) (*v1.TerminationReportRes, error)
	TransferList(ctx context.Context, req *v1.TransferListReq) (*v1.TransferListRes, error)
	TransferExport(ctx context.Context, req *v1.TransferExportReq) (*v1.TransferExportRes, error)
	TransferReport(ctx context.Context, req *v1.TransferReportReq) (*v1.TransferReportRes, error)
	BulkImportCreate(ctx context.Context, req *v1.BulkImportCreateReq) (*v1.BulkImportCreateRes, error)
	BulkImportStatus(ctx context.Context, req *v1.BulkImportStatusReq) (*v1.BulkImportStatusRes, error)
	DuplicateList(ctx context.Context, req *v1.DuplicateListReq) (*v1.DuplicateListRes, error)
	DuplicateResolve(ctx context.Context, req *v1.DuplicateResolveReq) (*v1.DuplicateResolveRes, error)
	Export(ctx context.Context, req *v1.EmployeeExportReq) (*v1.EmployeeExportRes, error)
	IDCardPrint(ctx context.Context, req *v1.EmployeeIDCardPrintReq) (*v1.EmployeeIDCardPrintRes, error)
	LaborMinistryCertificationPrint(ctx context.Context, req *v1.LaborMinistryCertificationPrintReq) (*v1.LaborMinistryCertificationPrintRes, error)
	NssfFormPrint(ctx context.Context, req *v1.NssfFormPrintReq) (*v1.NssfFormPrintRes, error)
	PIIErase(ctx context.Context, req *v1.EmployeePIIEraseReq) (*v1.EmployeePIIEraseRes, error)
	BiometricEnroll(ctx context.Context, req *v1.BiometricEnrollmentReq) (*v1.BiometricEnrollmentRes, error)
	UploadPhoto(ctx context.Context, req *v1.EmployeePhotoUploadReq) (*v1.EmployeePhotoUploadRes, error)
	GetPhoto(ctx context.Context, req *v1.EmployeePhotoReq) (*v1.EmployeePhotoRes, error)
	NationalityList(ctx context.Context, req *v1.NationalityListReq) (*v1.NationalityListRes, error)
	BiometricDeviceList(ctx context.Context, req *v1.BiometricDeviceListReq) (*v1.BiometricDeviceListRes, error)
}

type IEmployeeCodeSettings interface {
	Get(ctx context.Context, req *v1.EmployeeCodeConfigGetReq) (*v1.EmployeeCodeConfigGetRes, error)
	Put(ctx context.Context, req *v1.EmployeeCodeConfigPutReq) (*v1.EmployeeCodeConfigPutRes, error)
	History(ctx context.Context, req *v1.EmployeeCodeHistoryReq) (*v1.EmployeeCodeHistoryRes, error)
}

var localEmployeeCodeSettings IEmployeeCodeSettings

func EmployeeCodeSettings() IEmployeeCodeSettings {
	if localEmployeeCodeSettings == nil {
		panic("IEmployeeCodeSettings implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localEmployeeCodeSettings
}

func RegisterEmployeeCodeSettings(i IEmployeeCodeSettings) {
	localEmployeeCodeSettings = i
}

type IPositionCompensation interface {
	PositionList(ctx context.Context, req *v1.PositionHistoryListReq) (*v1.PositionHistoryListRes, error)
	PositionCreate(ctx context.Context, req *v1.PositionHistoryCreateReq) (*v1.PositionHistoryCreateRes, error)
	ContractList(ctx context.Context, req *v1.ContractHistoryListReq) (*v1.ContractHistoryListRes, error)
	ContractCreate(ctx context.Context, req *v1.ContractHistoryCreateReq) (*v1.ContractHistoryCreateRes, error)
	ContractPrint(ctx context.Context, req *v1.ContractPrintReq) (*v1.ContractPrintRes, error)
	ContractsPrintMerged(ctx context.Context, req *v1.ContractsPrintMergedReq) (*v1.ContractsPrintMergedRes, error)
	EmployeePaymentSettingList(ctx context.Context, req *v1.EmployeePaymentSettingListReq) (*v1.EmployeePaymentSettingListRes, error)
	EmployeePaymentSettingCreate(ctx context.Context, req *v1.EmployeePaymentSettingCreateReq) (*v1.EmployeePaymentSettingCreateRes, error)
	EmployeePaymentSettingEnd(ctx context.Context, req *v1.EmployeePaymentSettingEndReq) (*v1.EmployeePaymentSettingEndRes, error)
	PaymentSettingList(ctx context.Context, req *v1.PaymentSettingListReq) (*v1.PaymentSettingListRes, error)
	PaymentSettingCreate(ctx context.Context, req *v1.PaymentSettingCreateReq) (*v1.PaymentSettingCreateRes, error)
	PaymentSettingPatch(ctx context.Context, req *v1.PaymentSettingPatchReq) (*v1.PaymentSettingPatchRes, error)
	BankAccountList(ctx context.Context, req *v1.BankAccountListReq) (*v1.BankAccountListRes, error)
	BankAccountCreate(ctx context.Context, req *v1.BankAccountCreateReq) (*v1.BankAccountCreateRes, error)
	BankAccountPatch(ctx context.Context, req *v1.BankAccountPatchReq) (*v1.BankAccountPatchRes, error)
	EmployeeUnionList(ctx context.Context, req *v1.EmployeeUnionListReq) (*v1.EmployeeUnionListRes, error)
	EmployeeUnionCreate(ctx context.Context, req *v1.EmployeeUnionCreateReq) (*v1.EmployeeUnionCreateRes, error)
	EmployeeUnionPatch(ctx context.Context, req *v1.EmployeeUnionPatchReq) (*v1.EmployeeUnionPatchRes, error)
	UnionList(ctx context.Context, req *v1.UnionListReq) (*v1.UnionListRes, error)
	FamilyList(ctx context.Context, req *v1.FamilyListReq) (*v1.FamilyListRes, error)
	FamilyCreate(ctx context.Context, req *v1.FamilyCreateReq) (*v1.FamilyCreateRes, error)
	FamilyPatch(ctx context.Context, req *v1.FamilyPatchReq) (*v1.FamilyPatchRes, error)
	FamilyDelete(ctx context.Context, req *v1.FamilyDeleteReq) (*v1.FamilyDeleteRes, error)
	EmployeeFamilyBoardList(ctx context.Context, req *v1.EmployeeFamilyBoardListReq) (*v1.EmployeeFamilyBoardListRes, error)
	JobHistoryList(ctx context.Context, req *v1.JobHistoryListReq) (*v1.JobHistoryListRes, error)
	JobHistoryCreate(ctx context.Context, req *v1.JobHistoryCreateReq) (*v1.JobHistoryCreateRes, error)
	JobHistoryPatch(ctx context.Context, req *v1.JobHistoryPatchReq) (*v1.JobHistoryPatchRes, error)
	JobHistoryDelete(ctx context.Context, req *v1.JobHistoryDeleteReq) (*v1.JobHistoryDeleteRes, error)
	PositionDropdownList(ctx context.Context, req *v1.PositionListReq) (*v1.PositionListRes, error)
	PositionMasterCreate(ctx context.Context, req *v1.PositionMasterCreateReq) (*v1.PositionMasterCreateRes, error)
	PositionMasterPatch(ctx context.Context, req *v1.PositionMasterPatchReq) (*v1.PositionMasterPatchRes, error)
	PositionMasterDelete(ctx context.Context, req *v1.PositionMasterDeleteReq) (*v1.PositionMasterDeleteRes, error)
	SkillList(ctx context.Context, req *v1.SkillListReq) (*v1.SkillListRes, error)
	SkillCreate(ctx context.Context, req *v1.SkillCreateReq) (*v1.SkillCreateRes, error)
	SkillPatch(ctx context.Context, req *v1.SkillPatchReq) (*v1.SkillPatchRes, error)
	SkillDelete(ctx context.Context, req *v1.SkillDeleteReq) (*v1.SkillDeleteRes, error)
	GradeList(ctx context.Context, req *v1.GradeListReq) (*v1.GradeListRes, error)
	GradeCreate(ctx context.Context, req *v1.GradeCreateReq) (*v1.GradeCreateRes, error)
	GradePatch(ctx context.Context, req *v1.GradePatchReq) (*v1.GradePatchRes, error)
	GradeDelete(ctx context.Context, req *v1.GradeDeleteReq) (*v1.GradeDeleteRes, error)
	EmploymentContractList(ctx context.Context, req *v1.EmploymentContractListReq) (*v1.EmploymentContractListRes, error)
	EmploymentContractCreate(ctx context.Context, req *v1.EmploymentContractCreateReq) (*v1.EmploymentContractCreateRes, error)
	EmploymentContractPatch(ctx context.Context, req *v1.EmploymentContractPatchReq) (*v1.EmploymentContractPatchRes, error)
	EmploymentContractDelete(ctx context.Context, req *v1.EmploymentContractDeleteReq) (*v1.EmploymentContractDeleteRes, error)

	ContractNextSuggestion(ctx context.Context, req *v1.ContractNextSuggestionReq) (*v1.ContractNextSuggestionRes, error)
	ContractExpiringList(ctx context.Context, req *v1.ContractExpiringListReq) (*v1.ContractExpiringListRes, error)
	ContractEvaluationList(ctx context.Context, req *v1.ContractEvaluationListReq) (*v1.ContractEvaluationListRes, error)
	ContractEvaluationGenerateBatch(ctx context.Context, req *v1.ContractEvaluationGenerateBatchReq) (*v1.ContractEvaluationGenerateBatchRes, error)
	ContractEvaluationSupervisorScore(ctx context.Context, req *v1.ContractEvaluationSupervisorScoreReq) (*v1.ContractEvaluationSupervisorScoreRes, error)
	ContractEvaluationMgmtDecision(ctx context.Context, req *v1.ContractEvaluationMgmtDecisionReq) (*v1.ContractEvaluationMgmtDecisionRes, error)
	ContractBatchRenew(ctx context.Context, req *v1.ContractBatchRenewReq) (*v1.ContractBatchRenewRes, error)
	ContractMyPendingOffer(ctx context.Context, req *v1.ContractMyPendingOfferReq) (*v1.ContractMyPendingOfferRes, error)
	ContractWorkerDecision(ctx context.Context, req *v1.ContractWorkerDecisionReq) (*v1.ContractWorkerDecisionRes, error)
	ContractEvaluationPrintPdf(ctx context.Context, req *v1.ContractEvaluationPrintPdfReq) (*v1.ContractEvaluationPrintPdfRes, error)
	PositionCompensationBoardList(ctx context.Context, req *v1.PositionCompensationBoardListReq) (*v1.PositionCompensationBoardListRes, error)
	PositionCompensationBoardExport(ctx context.Context, req *v1.PositionCompensationBoardExportReq) (*v1.PositionCompensationBoardExportRes, error)
	PositionCompensationBoardReport(ctx context.Context, req *v1.PositionCompensationBoardReportReq) (*v1.PositionCompensationBoardReportRes, error)
	EmployeeUnionBoardList(ctx context.Context, req *v1.EmployeeUnionBoardListReq) (*v1.EmployeeUnionBoardListRes, error)
	EmployeeUnionBoardExport(ctx context.Context, req *v1.EmployeeUnionBoardExportReq) (*v1.EmployeeUnionBoardExportRes, error)
	EmployeeUnionBoardReport(ctx context.Context, req *v1.EmployeeUnionBoardReportReq) (*v1.EmployeeUnionBoardReportRes, error)
	EmployeeContractBoardList(ctx context.Context, req *v1.EmployeeContractBoardListReq) (*v1.EmployeeContractBoardListRes, error)
	EmployeeContractBoardExport(ctx context.Context, req *v1.EmployeeContractBoardExportReq) (*v1.EmployeeContractBoardExportRes, error)
	EmployeeContractBoardReport(ctx context.Context, req *v1.EmployeeContractBoardReportReq) (*v1.EmployeeContractBoardReportRes, error)
}

var localPositionCompensation IPositionCompensation

func PositionCompensation() IPositionCompensation {
	if localPositionCompensation == nil {
		panic("IPositionCompensation implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localPositionCompensation
}

func RegisterPositionCompensation(i IPositionCompensation) {
	localPositionCompensation = i
}

type IDocuments interface {
	List(ctx context.Context, req *v1.DocumentListReq) (*v1.DocumentListRes, error)
	Upload(ctx context.Context, req *v1.DocumentUploadReq) (*v1.DocumentUploadRes, error)
	Detect(ctx context.Context, req *v1.DocumentDetectReq) (*v1.DocumentDetectRes, error)
	Verify(ctx context.Context, req *v1.DocumentVerifyReq) (*v1.DocumentVerifyRes, error)
	Download(ctx context.Context, req *v1.DocumentDownloadReq) (*v1.DocumentDownloadRes, error)
	BoardList(ctx context.Context, req *v1.EmployeeDocumentBoardListReq) (*v1.EmployeeDocumentBoardListRes, error)
	BoardExport(ctx context.Context, req *v1.EmployeeDocumentBoardExportReq) (*v1.EmployeeDocumentBoardExportRes, error)
	BoardReport(ctx context.Context, req *v1.EmployeeDocumentBoardReportReq) (*v1.EmployeeDocumentBoardReportRes, error)
}

var localDocuments IDocuments

func Documents() IDocuments {
	if localDocuments == nil {
		panic("IDocuments implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localDocuments
}

func RegisterDocuments(i IDocuments) {
	localDocuments = i
}

type ITemplates interface {
	List(ctx context.Context, req *v1.TemplateListReq) (*v1.TemplateListRes, error)
	Upload(ctx context.Context, req *v1.TemplateUploadReq) (*v1.TemplateUploadRes, error)
	Patch(ctx context.Context, req *v1.TemplatePatchReq) (*v1.TemplatePatchRes, error)
	ReplaceFile(ctx context.Context, req *v1.TemplateReplaceFileReq) (*v1.TemplateReplaceFileRes, error)
	Delete(ctx context.Context, req *v1.TemplateDeleteReq) (*v1.TemplateDeleteRes, error)
	Download(ctx context.Context, req *v1.TemplateDownloadReq) (*v1.TemplateDownloadRes, error)
	Pdf(ctx context.Context, req *v1.TemplatePdfReq) (*v1.TemplatePdfRes, error)
	AdminList(ctx context.Context, req *v1.AdminTemplateListReq) (*v1.AdminTemplateListRes, error)
	AdminOverride(ctx context.Context, req *v1.AdminTemplateOverrideReq) (*v1.AdminTemplateOverrideRes, error)
}

var localTemplates ITemplates

func Templates() ITemplates {
	if localTemplates == nil {
		panic("ITemplates implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localTemplates
}

func RegisterTemplates(i ITemplates) {
	localTemplates = i
}

type IDisciplinary interface {
	List(ctx context.Context, req *v1.DisciplinaryListReq) (*v1.DisciplinaryListRes, error)
	Create(ctx context.Context, req *v1.DisciplinaryCreateReq) (*v1.DisciplinaryCreateRes, error)
	Get(ctx context.Context, req *v1.DisciplinaryGetReq) (*v1.DisciplinaryGetRes, error)
	Patch(ctx context.Context, req *v1.DisciplinaryPatchReq) (*v1.DisciplinaryPatchRes, error)
	Approve(ctx context.Context, req *v1.DisciplinaryApproveReq) (*v1.DisciplinaryApproveRes, error)
	ScanUpload(ctx context.Context, req *v1.DisciplinaryScanUploadReq) (*v1.DisciplinaryScanUploadRes, error)
	ScanDownload(ctx context.Context, req *v1.DisciplinaryScanDownloadReq) (*v1.DisciplinaryScanDownloadRes, error)
	PrintPdf(ctx context.Context, req *v1.DisciplinaryPrintPdfReq) (*v1.DisciplinaryPrintPdfRes, error)
	BoardList(ctx context.Context, req *v1.DisciplinaryBoardListReq) (*v1.DisciplinaryBoardListRes, error)
	BoardExport(ctx context.Context, req *v1.DisciplinaryBoardExportReq) (*v1.DisciplinaryBoardExportRes, error)
	BoardReport(ctx context.Context, req *v1.DisciplinaryBoardReportReq) (*v1.DisciplinaryBoardReportRes, error)
}

var localDisciplinary IDisciplinary

func Disciplinary() IDisciplinary {
	if localDisciplinary == nil {
		panic("IDisciplinary implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localDisciplinary
}

func RegisterDisciplinary(i IDisciplinary) {
	localDisciplinary = i
}

type ITraining interface {
	ProgrammeList(ctx context.Context, req *v1.TrainingProgrammeListReq) (*v1.TrainingProgrammeListRes, error)
	ProgrammeCreate(ctx context.Context, req *v1.TrainingProgrammeCreateReq) (*v1.TrainingProgrammeCreateRes, error)
	ProgrammeUpdate(ctx context.Context, req *v1.TrainingProgrammeUpdateReq) (*v1.TrainingProgrammeUpdateRes, error)
	ProgrammeDelete(ctx context.Context, req *v1.TrainingProgrammeDeleteReq) (*v1.TrainingProgrammeDeleteRes, error)
	Stats(ctx context.Context, req *v1.TrainingStatsReq) (*v1.TrainingStatsRes, error)
	NeverTrainedEmployees(ctx context.Context, req *v1.TrainingNeverTrainedEmployeesReq) (*v1.TrainingNeverTrainedEmployeesRes, error)
	SessionList(ctx context.Context, req *v1.TrainingSessionListReq) (*v1.TrainingSessionListRes, error)
	SessionCreate(ctx context.Context, req *v1.TrainingSessionCreateReq) (*v1.TrainingSessionCreateRes, error)
	SessionUpdate(ctx context.Context, req *v1.TrainingSessionUpdateReq) (*v1.TrainingSessionUpdateRes, error)
	SessionDelete(ctx context.Context, req *v1.TrainingSessionDeleteReq) (*v1.TrainingSessionDeleteRes, error)
	EligibleEmployees(ctx context.Context, req *v1.TrainingEligibleEmployeesReq) (*v1.TrainingEligibleEmployeesRes, error)
	ParticipantsList(ctx context.Context, req *v1.TrainingParticipantsListReq) (*v1.TrainingParticipantsListRes, error)
	ParticipantsAdd(ctx context.Context, req *v1.TrainingParticipantsAddReq) (*v1.TrainingParticipantsAddRes, error)
	ParticipantsUpdate(ctx context.Context, req *v1.TrainingParticipantsUpdateReq) (*v1.TrainingParticipantsUpdateRes, error)
	SessionComplete(ctx context.Context, req *v1.TrainingSessionCompleteReq) (*v1.TrainingSessionCompleteRes, error)
	SessionPrintPdf(ctx context.Context, req *v1.TrainingSessionPrintPdfReq) (*v1.TrainingSessionPrintPdfRes, error)
	Report(ctx context.Context, req *v1.TrainingReportReq) (*v1.TrainingReportRes, error)
}

var localTraining ITraining

func Training() ITraining {
	if localTraining == nil {
		panic("ITraining implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localTraining
}

func RegisterTraining(i ITraining) {
	localTraining = i
}

type IOrgStructure interface {
	DepartmentTree(ctx context.Context, req *v1.DepartmentTreeReq) (*v1.DepartmentTreeRes, error)
	CreateDepartment(ctx context.Context, req *v1.DepartmentCreateReq) (*v1.DepartmentCreateRes, error)
	UpdateDepartment(ctx context.Context, req *v1.DepartmentUpdateReq) (*v1.DepartmentUpdateRes, error)
	DeleteDepartment(ctx context.Context, req *v1.DepartmentDeleteReq) (*v1.DepartmentDeleteRes, error)
	PlantList(ctx context.Context, req *v1.PlantListReq) (*v1.PlantListRes, error)
	CostCenterList(ctx context.Context, req *v1.CostCenterListReq) (*v1.CostCenterListRes, error)
	Headcount(ctx context.Context, req *v1.HeadcountReq) (*v1.HeadcountRes, error)
	ProductionLineList(ctx context.Context, req *v1.ProductionLineListReq) (*v1.ProductionLineListRes, error)
	ProductionLineCreate(ctx context.Context, req *v1.ProductionLineCreateReq) (*v1.ProductionLineCreateRes, error)
	ProductionLinePatch(ctx context.Context, req *v1.ProductionLinePatchReq) (*v1.ProductionLinePatchRes, error)
	ProductionLineDelete(ctx context.Context, req *v1.ProductionLineDeleteReq) (*v1.ProductionLineDeleteRes, error)
	OrgChart(ctx context.Context, req *v1.OrgChartReq) (*v1.OrgChartRes, error)
	AssignPlantSupervisor(ctx context.Context, req *v1.PlantSupervisorPatchReq) (*v1.PlantSupervisorPatchRes, error)
	AssignDepartmentSupervisor(ctx context.Context, req *v1.DepartmentSupervisorPatchReq) (*v1.DepartmentSupervisorPatchRes, error)
	AssignLineSupervisor(ctx context.Context, req *v1.ProductionLineSupervisorPatchReq) (*v1.ProductionLineSupervisorPatchRes, error)
	ShiftList(ctx context.Context, req *v1.ShiftListReq) (*v1.ShiftListRes, error)
	UserList(ctx context.Context, req *v1.UserListReq) (*v1.UserListRes, error)
	LocationList(ctx context.Context, req *v1.LocationListReq) (*v1.LocationListRes, error)
	DepartmentShiftList(ctx context.Context, req *v1.DepartmentShiftListReq) (*v1.DepartmentShiftListRes, error)
}

var localOrgStructure IOrgStructure

func OrgStructure() IOrgStructure {
	if localOrgStructure == nil {
		panic("IOrgStructure implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localOrgStructure
}

func RegisterOrgStructure(i IOrgStructure) {
	localOrgStructure = i
}

type IAudit interface {
	EmployeeAuditLog(ctx context.Context, req *v1.EmployeeAuditLogReq) (*v1.EmployeeAuditLogRes, error)
	GlobalAuditLog(ctx context.Context, req *v1.GlobalAuditLogReq) (*v1.GlobalAuditLogRes, error)
}

var localAudit IAudit

func Audit() IAudit {
	if localAudit == nil {
		panic("IAudit implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localAudit
}

func RegisterAudit(i IAudit) {
	localAudit = i
}

var localEmployeeRegistry IEmployeeRegistry

func EmployeeRegistry() IEmployeeRegistry {
	if localEmployeeRegistry == nil {
		panic("IEmployeeRegistry implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localEmployeeRegistry
}

func RegisterEmployeeRegistry(i IEmployeeRegistry) {
	localEmployeeRegistry = i
}

type IPlantRegistration interface {
	UpdatePlant(ctx context.Context, req *v1.PlantUpdateReq) (*v1.PlantUpdateRes, error)
	Get(ctx context.Context, req *v1.PlantRegistrationGetReq) (*v1.PlantRegistrationGetRes, error)
	Put(ctx context.Context, req *v1.PlantRegistrationPutReq) (*v1.PlantRegistrationPutRes, error)
	UploadLogo(ctx context.Context, req *v1.PlantLogoUploadReq) (*v1.PlantLogoUploadRes, error)
	GetLogo(ctx context.Context, req *v1.PlantLogoGetReq) (*v1.PlantLogoGetRes, error)
}

var localPlantRegistration IPlantRegistration

func PlantRegistration() IPlantRegistration {
	if localPlantRegistration == nil {
		panic("IPlantRegistration implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localPlantRegistration
}

func RegisterPlantRegistration(i IPlantRegistration) {
	localPlantRegistration = i
}

type IPlantPayrollCurrency interface {
	Get(ctx context.Context, req *v1.PlantPayrollCurrencyGetReq) (*v1.PlantPayrollCurrencyGetRes, error)
	Put(ctx context.Context, req *v1.PlantPayrollCurrencyPutReq) (*v1.PlantPayrollCurrencyPutRes, error)
	History(ctx context.Context, req *v1.PlantPayrollCurrencyHistoryGetReq) (*v1.PlantPayrollCurrencyHistoryGetRes, error)
	NbcRate(ctx context.Context, req *v1.PlantPayrollCurrencyNbcRateGetReq) (*v1.PlantPayrollCurrencyNbcRateGetRes, error)
}

var localPlantPayrollCurrency IPlantPayrollCurrency

func PlantPayrollCurrency() IPlantPayrollCurrency {
	if localPlantPayrollCurrency == nil {
		panic("IPlantPayrollCurrency implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localPlantPayrollCurrency
}

func RegisterPlantPayrollCurrency(i IPlantPayrollCurrency) {
	localPlantPayrollCurrency = i
}

type IPlantTransportationAllowance interface {
	Get(ctx context.Context, req *v1.PlantTransportationAllowanceGetReq) (*v1.PlantTransportationAllowanceGetRes, error)
	Put(ctx context.Context, req *v1.PlantTransportationAllowancePutReq) (*v1.PlantTransportationAllowancePutRes, error)
	History(ctx context.Context, req *v1.PlantTransportationAllowanceHistoryGetReq) (*v1.PlantTransportationAllowanceHistoryGetRes, error)
}

var localPlantTransportationAllowance IPlantTransportationAllowance

func PlantTransportationAllowance() IPlantTransportationAllowance {
	if localPlantTransportationAllowance == nil {
		panic("IPlantTransportationAllowance implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localPlantTransportationAllowance
}

func RegisterPlantTransportationAllowance(i IPlantTransportationAllowance) {
	localPlantTransportationAllowance = i
}

type IPlantNotificationRules interface {
	Get(ctx context.Context, req *v1.PlantNotificationRulesGetReq) (*v1.PlantNotificationRulesGetRes, error)
	Put(ctx context.Context, req *v1.PlantNotificationRulesPutReq) (*v1.PlantNotificationRulesPutRes, error)
}

var localPlantNotificationRules IPlantNotificationRules

func PlantNotificationRules() IPlantNotificationRules {
	if localPlantNotificationRules == nil {
		panic("IPlantNotificationRules implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localPlantNotificationRules
}

func RegisterPlantNotificationRules(i IPlantNotificationRules) {
	localPlantNotificationRules = i
}

type IPlantChildTaxDependent interface {
	Get(ctx context.Context, req *v1.PlantChildTaxDependentGetReq) (*v1.PlantChildTaxDependentGetRes, error)
	Put(ctx context.Context, req *v1.PlantChildTaxDependentPutReq) (*v1.PlantChildTaxDependentPutRes, error)
}

var localPlantChildTaxDependent IPlantChildTaxDependent

func PlantChildTaxDependent() IPlantChildTaxDependent {
	if localPlantChildTaxDependent == nil {
		panic("IPlantChildTaxDependent implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localPlantChildTaxDependent
}

func RegisterPlantChildTaxDependent(i IPlantChildTaxDependent) {
	localPlantChildTaxDependent = i
}

type IUserTableSettings interface {
	Get(ctx context.Context, req *v1.UserTableSettingGetReq) (*v1.UserTableSettingGetRes, error)
	Put(ctx context.Context, req *v1.UserTableSettingPutReq) (*v1.UserTableSettingPutRes, error)
	Delete(ctx context.Context, req *v1.UserTableSettingDeleteReq) (*v1.UserTableSettingDeleteRes, error)
}

var localUserTableSettings IUserTableSettings

func UserTableSettings() IUserTableSettings {
	if localUserTableSettings == nil {
		panic("IUserTableSettings implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localUserTableSettings
}

func RegisterUserTableSettings(i IUserTableSettings) {
	localUserTableSettings = i
}

type INotifications interface {
	NotificationList(ctx context.Context, req *v1.NotificationListReq) (*v1.NotificationListRes, error)
	NotificationMarkRead(ctx context.Context, req *v1.NotificationMarkReadReq) (*v1.NotificationMarkReadRes, error)
	NotificationMarkAllRead(ctx context.Context, req *v1.NotificationMarkAllReadReq) (*v1.NotificationMarkAllReadRes, error)
	NotificationRulesGet(ctx context.Context, req *v1.NotificationRulesGetReq) (*v1.NotificationRulesGetRes, error)
	NotificationRulesPut(ctx context.Context, req *v1.NotificationRulesPutReq) (*v1.NotificationRulesPutRes, error)
	NotificationSummary(ctx context.Context, req *v1.NotificationSummaryReq) (*v1.NotificationSummaryRes, error)
}

var localNotifications INotifications

func Notifications() INotifications {
	if localNotifications == nil {
		panic("INotifications implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localNotifications
}

func RegisterNotifications(i INotifications) {
	localNotifications = i
}

type IUserPreferences interface {
	LanguagePrefGet(ctx context.Context, req *v1.UserLanguagePrefGetReq) (*v1.UserLanguagePrefGetRes, error)
	LanguagePrefPut(ctx context.Context, req *v1.UserLanguagePrefPutReq) (*v1.UserLanguagePrefPutRes, error)
	MeGet(ctx context.Context, req *v1.UserMeGetReq) (*v1.UserMeGetRes, error)
	MePatch(ctx context.Context, req *v1.UserMePatchReq) (*v1.UserMePatchRes, error)
	AvatarUpload(ctx context.Context, req *v1.UserAvatarUploadReq) (*v1.UserAvatarUploadRes, error)
	AvatarGet(ctx context.Context, req *v1.UserAvatarGetReq) (*v1.UserAvatarGetRes, error)
}

var localUserPreferences IUserPreferences

func UserPreferences() IUserPreferences {
	if localUserPreferences == nil {
		panic("IUserPreferences implementation not registered — missing blank import of internal/logic/workforce?")
	}
	return localUserPreferences
}

func RegisterUserPreferences(i IUserPreferences) {
	localUserPreferences = i
}
