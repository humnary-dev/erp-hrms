package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type PositionCompensationController struct{}

func NewPositionCompensationController() *PositionCompensationController {
	return &PositionCompensationController{}
}

func (c *PositionCompensationController) PositionList(ctx context.Context, req *v1.PositionHistoryListReq) (*v1.PositionHistoryListRes, error) {
	return service.PositionCompensation().PositionList(ctx, req)
}
func (c *PositionCompensationController) PositionCreate(ctx context.Context, req *v1.PositionHistoryCreateReq) (*v1.PositionHistoryCreateRes, error) {
	return service.PositionCompensation().PositionCreate(ctx, req)
}
func (c *PositionCompensationController) ContractList(ctx context.Context, req *v1.ContractHistoryListReq) (*v1.ContractHistoryListRes, error) {
	return service.PositionCompensation().ContractList(ctx, req)
}
func (c *PositionCompensationController) ContractCreate(ctx context.Context, req *v1.ContractHistoryCreateReq) (*v1.ContractHistoryCreateRes, error) {
	return service.PositionCompensation().ContractCreate(ctx, req)
}
func (c *PositionCompensationController) ContractPrint(ctx context.Context, req *v1.ContractPrintReq) (*v1.ContractPrintRes, error) {
	return service.PositionCompensation().ContractPrint(ctx, req)
}
func (c *PositionCompensationController) ContractsPrintMerged(ctx context.Context, req *v1.ContractsPrintMergedReq) (*v1.ContractsPrintMergedRes, error) {
	return service.PositionCompensation().ContractsPrintMerged(ctx, req)
}
func (c *PositionCompensationController) EmployeePaymentSettingList(ctx context.Context, req *v1.EmployeePaymentSettingListReq) (*v1.EmployeePaymentSettingListRes, error) {
	return service.PositionCompensation().EmployeePaymentSettingList(ctx, req)
}
func (c *PositionCompensationController) EmployeePaymentSettingCreate(ctx context.Context, req *v1.EmployeePaymentSettingCreateReq) (*v1.EmployeePaymentSettingCreateRes, error) {
	return service.PositionCompensation().EmployeePaymentSettingCreate(ctx, req)
}
func (c *PositionCompensationController) EmployeePaymentSettingEnd(ctx context.Context, req *v1.EmployeePaymentSettingEndReq) (*v1.EmployeePaymentSettingEndRes, error) {
	return service.PositionCompensation().EmployeePaymentSettingEnd(ctx, req)
}
func (c *PositionCompensationController) PaymentSettingList(ctx context.Context, req *v1.PaymentSettingListReq) (*v1.PaymentSettingListRes, error) {
	return service.PositionCompensation().PaymentSettingList(ctx, req)
}
func (c *PositionCompensationController) PaymentSettingCreate(ctx context.Context, req *v1.PaymentSettingCreateReq) (*v1.PaymentSettingCreateRes, error) {
	return service.PositionCompensation().PaymentSettingCreate(ctx, req)
}
func (c *PositionCompensationController) PaymentSettingPatch(ctx context.Context, req *v1.PaymentSettingPatchReq) (*v1.PaymentSettingPatchRes, error) {
	return service.PositionCompensation().PaymentSettingPatch(ctx, req)
}
func (c *PositionCompensationController) BankAccountList(ctx context.Context, req *v1.BankAccountListReq) (*v1.BankAccountListRes, error) {
	return service.PositionCompensation().BankAccountList(ctx, req)
}
func (c *PositionCompensationController) BankAccountCreate(ctx context.Context, req *v1.BankAccountCreateReq) (*v1.BankAccountCreateRes, error) {
	return service.PositionCompensation().BankAccountCreate(ctx, req)
}
func (c *PositionCompensationController) BankAccountPatch(ctx context.Context, req *v1.BankAccountPatchReq) (*v1.BankAccountPatchRes, error) {
	return service.PositionCompensation().BankAccountPatch(ctx, req)
}
func (c *PositionCompensationController) EmployeeUnionList(ctx context.Context, req *v1.EmployeeUnionListReq) (*v1.EmployeeUnionListRes, error) {
	return service.PositionCompensation().EmployeeUnionList(ctx, req)
}
func (c *PositionCompensationController) EmployeeUnionCreate(ctx context.Context, req *v1.EmployeeUnionCreateReq) (*v1.EmployeeUnionCreateRes, error) {
	return service.PositionCompensation().EmployeeUnionCreate(ctx, req)
}
func (c *PositionCompensationController) EmployeeUnionPatch(ctx context.Context, req *v1.EmployeeUnionPatchReq) (*v1.EmployeeUnionPatchRes, error) {
	return service.PositionCompensation().EmployeeUnionPatch(ctx, req)
}
func (c *PositionCompensationController) UnionList(ctx context.Context, req *v1.UnionListReq) (*v1.UnionListRes, error) {
	return service.PositionCompensation().UnionList(ctx, req)
}
func (c *PositionCompensationController) EmployeeUnionBoardList(ctx context.Context, req *v1.EmployeeUnionBoardListReq) (*v1.EmployeeUnionBoardListRes, error) {
	return service.PositionCompensation().EmployeeUnionBoardList(ctx, req)
}
func (c *PositionCompensationController) EmployeeUnionBoardExport(ctx context.Context, req *v1.EmployeeUnionBoardExportReq) (*v1.EmployeeUnionBoardExportRes, error) {
	return service.PositionCompensation().EmployeeUnionBoardExport(ctx, req)
}
func (c *PositionCompensationController) EmployeeUnionBoardReport(ctx context.Context, req *v1.EmployeeUnionBoardReportReq) (*v1.EmployeeUnionBoardReportRes, error) {
	return service.PositionCompensation().EmployeeUnionBoardReport(ctx, req)
}
func (c *PositionCompensationController) FamilyList(ctx context.Context, req *v1.FamilyListReq) (*v1.FamilyListRes, error) {
	return service.PositionCompensation().FamilyList(ctx, req)
}
func (c *PositionCompensationController) FamilyCreate(ctx context.Context, req *v1.FamilyCreateReq) (*v1.FamilyCreateRes, error) {
	return service.PositionCompensation().FamilyCreate(ctx, req)
}
func (c *PositionCompensationController) FamilyPatch(ctx context.Context, req *v1.FamilyPatchReq) (*v1.FamilyPatchRes, error) {
	return service.PositionCompensation().FamilyPatch(ctx, req)
}
func (c *PositionCompensationController) FamilyDelete(ctx context.Context, req *v1.FamilyDeleteReq) (*v1.FamilyDeleteRes, error) {
	return service.PositionCompensation().FamilyDelete(ctx, req)
}
func (c *PositionCompensationController) EmployeeFamilyBoardList(ctx context.Context, req *v1.EmployeeFamilyBoardListReq) (*v1.EmployeeFamilyBoardListRes, error) {
	return service.PositionCompensation().EmployeeFamilyBoardList(ctx, req)
}
func (c *PositionCompensationController) JobHistoryList(ctx context.Context, req *v1.JobHistoryListReq) (*v1.JobHistoryListRes, error) {
	return service.PositionCompensation().JobHistoryList(ctx, req)
}
func (c *PositionCompensationController) JobHistoryCreate(ctx context.Context, req *v1.JobHistoryCreateReq) (*v1.JobHistoryCreateRes, error) {
	return service.PositionCompensation().JobHistoryCreate(ctx, req)
}
func (c *PositionCompensationController) JobHistoryPatch(ctx context.Context, req *v1.JobHistoryPatchReq) (*v1.JobHistoryPatchRes, error) {
	return service.PositionCompensation().JobHistoryPatch(ctx, req)
}
func (c *PositionCompensationController) JobHistoryDelete(ctx context.Context, req *v1.JobHistoryDeleteReq) (*v1.JobHistoryDeleteRes, error) {
	return service.PositionCompensation().JobHistoryDelete(ctx, req)
}
func (c *PositionCompensationController) PositionDropdownList(ctx context.Context, req *v1.PositionListReq) (*v1.PositionListRes, error) {
	return service.PositionCompensation().PositionDropdownList(ctx, req)
}
func (c *PositionCompensationController) SkillList(ctx context.Context, req *v1.SkillListReq) (*v1.SkillListRes, error) {
	return service.PositionCompensation().SkillList(ctx, req)
}
func (c *PositionCompensationController) GradeList(ctx context.Context, req *v1.GradeListReq) (*v1.GradeListRes, error) {
	return service.PositionCompensation().GradeList(ctx, req)
}

func (c *PositionCompensationController) PositionMasterCreate(ctx context.Context, req *v1.PositionMasterCreateReq) (*v1.PositionMasterCreateRes, error) {
	return service.PositionCompensation().PositionMasterCreate(ctx, req)
}
func (c *PositionCompensationController) PositionMasterPatch(ctx context.Context, req *v1.PositionMasterPatchReq) (*v1.PositionMasterPatchRes, error) {
	return service.PositionCompensation().PositionMasterPatch(ctx, req)
}
func (c *PositionCompensationController) PositionMasterDelete(ctx context.Context, req *v1.PositionMasterDeleteReq) (*v1.PositionMasterDeleteRes, error) {
	return service.PositionCompensation().PositionMasterDelete(ctx, req)
}
func (c *PositionCompensationController) SkillCreate(ctx context.Context, req *v1.SkillCreateReq) (*v1.SkillCreateRes, error) {
	return service.PositionCompensation().SkillCreate(ctx, req)
}
func (c *PositionCompensationController) SkillPatch(ctx context.Context, req *v1.SkillPatchReq) (*v1.SkillPatchRes, error) {
	return service.PositionCompensation().SkillPatch(ctx, req)
}
func (c *PositionCompensationController) SkillDelete(ctx context.Context, req *v1.SkillDeleteReq) (*v1.SkillDeleteRes, error) {
	return service.PositionCompensation().SkillDelete(ctx, req)
}
func (c *PositionCompensationController) GradeCreate(ctx context.Context, req *v1.GradeCreateReq) (*v1.GradeCreateRes, error) {
	return service.PositionCompensation().GradeCreate(ctx, req)
}
func (c *PositionCompensationController) GradePatch(ctx context.Context, req *v1.GradePatchReq) (*v1.GradePatchRes, error) {
	return service.PositionCompensation().GradePatch(ctx, req)
}
func (c *PositionCompensationController) GradeDelete(ctx context.Context, req *v1.GradeDeleteReq) (*v1.GradeDeleteRes, error) {
	return service.PositionCompensation().GradeDelete(ctx, req)
}

func (c *PositionCompensationController) EmploymentContractList(ctx context.Context, req *v1.EmploymentContractListReq) (*v1.EmploymentContractListRes, error) {
	return service.PositionCompensation().EmploymentContractList(ctx, req)
}

func (c *PositionCompensationController) EmploymentContractCreate(ctx context.Context, req *v1.EmploymentContractCreateReq) (*v1.EmploymentContractCreateRes, error) {
	return service.PositionCompensation().EmploymentContractCreate(ctx, req)
}

func (c *PositionCompensationController) EmploymentContractPatch(ctx context.Context, req *v1.EmploymentContractPatchReq) (*v1.EmploymentContractPatchRes, error) {
	return service.PositionCompensation().EmploymentContractPatch(ctx, req)
}

func (c *PositionCompensationController) EmploymentContractDelete(ctx context.Context, req *v1.EmploymentContractDeleteReq) (*v1.EmploymentContractDeleteRes, error) {
	return service.PositionCompensation().EmploymentContractDelete(ctx, req)
}

func (c *PositionCompensationController) ContractNextSuggestion(ctx context.Context, req *v1.ContractNextSuggestionReq) (*v1.ContractNextSuggestionRes, error) {
	return service.PositionCompensation().ContractNextSuggestion(ctx, req)
}

func (c *PositionCompensationController) ContractExpiringList(ctx context.Context, req *v1.ContractExpiringListReq) (*v1.ContractExpiringListRes, error) {
	return service.PositionCompensation().ContractExpiringList(ctx, req)
}

func (c *PositionCompensationController) ContractEvaluationList(ctx context.Context, req *v1.ContractEvaluationListReq) (*v1.ContractEvaluationListRes, error) {
	return service.PositionCompensation().ContractEvaluationList(ctx, req)
}

func (c *PositionCompensationController) ContractEvaluationGenerateBatch(ctx context.Context, req *v1.ContractEvaluationGenerateBatchReq) (*v1.ContractEvaluationGenerateBatchRes, error) {
	return service.PositionCompensation().ContractEvaluationGenerateBatch(ctx, req)
}

func (c *PositionCompensationController) ContractEvaluationSupervisorScore(ctx context.Context, req *v1.ContractEvaluationSupervisorScoreReq) (*v1.ContractEvaluationSupervisorScoreRes, error) {
	return service.PositionCompensation().ContractEvaluationSupervisorScore(ctx, req)
}

func (c *PositionCompensationController) ContractEvaluationMgmtDecision(ctx context.Context, req *v1.ContractEvaluationMgmtDecisionReq) (*v1.ContractEvaluationMgmtDecisionRes, error) {
	return service.PositionCompensation().ContractEvaluationMgmtDecision(ctx, req)
}

func (c *PositionCompensationController) ContractBatchRenew(ctx context.Context, req *v1.ContractBatchRenewReq) (*v1.ContractBatchRenewRes, error) {
	return service.PositionCompensation().ContractBatchRenew(ctx, req)
}

func (c *PositionCompensationController) ContractMyPendingOffer(ctx context.Context, req *v1.ContractMyPendingOfferReq) (*v1.ContractMyPendingOfferRes, error) {
	return service.PositionCompensation().ContractMyPendingOffer(ctx, req)
}

func (c *PositionCompensationController) ContractWorkerDecision(ctx context.Context, req *v1.ContractWorkerDecisionReq) (*v1.ContractWorkerDecisionRes, error) {
	return service.PositionCompensation().ContractWorkerDecision(ctx, req)
}

func (c *PositionCompensationController) ContractEvaluationPrintPdf(ctx context.Context, req *v1.ContractEvaluationPrintPdfReq) (*v1.ContractEvaluationPrintPdfRes, error) {
	return service.PositionCompensation().ContractEvaluationPrintPdf(ctx, req)
}

func (c *PositionCompensationController) PositionCompensationBoardList(ctx context.Context, req *v1.PositionCompensationBoardListReq) (*v1.PositionCompensationBoardListRes, error) {
	return service.PositionCompensation().PositionCompensationBoardList(ctx, req)
}

func (c *PositionCompensationController) PositionCompensationBoardExport(ctx context.Context, req *v1.PositionCompensationBoardExportReq) (*v1.PositionCompensationBoardExportRes, error) {
	return service.PositionCompensation().PositionCompensationBoardExport(ctx, req)
}

func (c *PositionCompensationController) PositionCompensationBoardReport(ctx context.Context, req *v1.PositionCompensationBoardReportReq) (*v1.PositionCompensationBoardReportRes, error) {
	return service.PositionCompensation().PositionCompensationBoardReport(ctx, req)
}

func (c *PositionCompensationController) EmployeeContractBoardList(ctx context.Context, req *v1.EmployeeContractBoardListReq) (*v1.EmployeeContractBoardListRes, error) {
	return service.PositionCompensation().EmployeeContractBoardList(ctx, req)
}

func (c *PositionCompensationController) EmployeeContractBoardExport(ctx context.Context, req *v1.EmployeeContractBoardExportReq) (*v1.EmployeeContractBoardExportRes, error) {
	return service.PositionCompensation().EmployeeContractBoardExport(ctx, req)
}

func (c *PositionCompensationController) EmployeeContractBoardReport(ctx context.Context, req *v1.EmployeeContractBoardReportReq) (*v1.EmployeeContractBoardReportRes, error) {
	return service.PositionCompensation().EmployeeContractBoardReport(ctx, req)
}

