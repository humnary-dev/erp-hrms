package workforce

import (
	"context"

	v1 "github.com/factoryhrms/hrms-backend/api/v1/workforce"
	"github.com/factoryhrms/hrms-backend/internal/service"
)

type TrainingController struct{}

func NewTrainingController() *TrainingController {
	return &TrainingController{}
}

func (c *TrainingController) ProgrammeList(ctx context.Context, req *v1.TrainingProgrammeListReq) (*v1.TrainingProgrammeListRes, error) {
	return service.Training().ProgrammeList(ctx, req)
}

func (c *TrainingController) ProgrammeCreate(ctx context.Context, req *v1.TrainingProgrammeCreateReq) (*v1.TrainingProgrammeCreateRes, error) {
	return service.Training().ProgrammeCreate(ctx, req)
}

func (c *TrainingController) ProgrammeUpdate(ctx context.Context, req *v1.TrainingProgrammeUpdateReq) (*v1.TrainingProgrammeUpdateRes, error) {
	return service.Training().ProgrammeUpdate(ctx, req)
}

func (c *TrainingController) ProgrammeDelete(ctx context.Context, req *v1.TrainingProgrammeDeleteReq) (*v1.TrainingProgrammeDeleteRes, error) {
	return service.Training().ProgrammeDelete(ctx, req)
}

func (c *TrainingController) Stats(ctx context.Context, req *v1.TrainingStatsReq) (*v1.TrainingStatsRes, error) {
	return service.Training().Stats(ctx, req)
}

func (c *TrainingController) NeverTrainedEmployees(ctx context.Context, req *v1.TrainingNeverTrainedEmployeesReq) (*v1.TrainingNeverTrainedEmployeesRes, error) {
	return service.Training().NeverTrainedEmployees(ctx, req)
}

func (c *TrainingController) SessionList(ctx context.Context, req *v1.TrainingSessionListReq) (*v1.TrainingSessionListRes, error) {
	return service.Training().SessionList(ctx, req)
}

func (c *TrainingController) SessionCreate(ctx context.Context, req *v1.TrainingSessionCreateReq) (*v1.TrainingSessionCreateRes, error) {
	return service.Training().SessionCreate(ctx, req)
}

func (c *TrainingController) SessionUpdate(ctx context.Context, req *v1.TrainingSessionUpdateReq) (*v1.TrainingSessionUpdateRes, error) {
	return service.Training().SessionUpdate(ctx, req)
}

func (c *TrainingController) SessionDelete(ctx context.Context, req *v1.TrainingSessionDeleteReq) (*v1.TrainingSessionDeleteRes, error) {
	return service.Training().SessionDelete(ctx, req)
}

func (c *TrainingController) EligibleEmployees(ctx context.Context, req *v1.TrainingEligibleEmployeesReq) (*v1.TrainingEligibleEmployeesRes, error) {
	return service.Training().EligibleEmployees(ctx, req)
}

func (c *TrainingController) ParticipantsList(ctx context.Context, req *v1.TrainingParticipantsListReq) (*v1.TrainingParticipantsListRes, error) {
	return service.Training().ParticipantsList(ctx, req)
}

func (c *TrainingController) ParticipantsAdd(ctx context.Context, req *v1.TrainingParticipantsAddReq) (*v1.TrainingParticipantsAddRes, error) {
	return service.Training().ParticipantsAdd(ctx, req)
}

func (c *TrainingController) ParticipantsUpdate(ctx context.Context, req *v1.TrainingParticipantsUpdateReq) (*v1.TrainingParticipantsUpdateRes, error) {
	return service.Training().ParticipantsUpdate(ctx, req)
}

func (c *TrainingController) SessionComplete(ctx context.Context, req *v1.TrainingSessionCompleteReq) (*v1.TrainingSessionCompleteRes, error) {
	return service.Training().SessionComplete(ctx, req)
}

func (c *TrainingController) SessionPrintPdf(ctx context.Context, req *v1.TrainingSessionPrintPdfReq) (*v1.TrainingSessionPrintPdfRes, error) {
	return service.Training().SessionPrintPdf(ctx, req)
}

func (c *TrainingController) Report(ctx context.Context, req *v1.TrainingReportReq) (*v1.TrainingReportRes, error) {
	return service.Training().Report(ctx, req)
}
