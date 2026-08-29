import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addTrainingParticipants,
  completeTrainingSession,
  createTrainingProgramme,
  createTrainingSession,
  deleteTrainingProgramme,
  deleteTrainingSession,
  fetchNeverTrainedEmployees,
  fetchTrainingEligibleEmployees,
  fetchTrainingParticipants,
  fetchTrainingProgrammes,
  fetchTrainingSessions,
  fetchTrainingStats,
  printTrainingSessionsPdf,
  reportCompletedTraining,
  updateTrainingParticipants,
  updateTrainingProgramme,
  updateTrainingSession,
} from "@/lib/api/training";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  TrainingEligibleEmployeesQuery,
  TrainingNeverTrainedEmployeesQuery,
  TrainingParticipantsAddRequest,
  TrainingParticipantsListQuery,
  TrainingParticipantsUpdateRequest,
  TrainingProgrammeCreateRequest,
  TrainingProgrammeUpdateRequest,
  TrainingSessionCreateRequest,
  TrainingSessionListQuery,
  TrainingSessionUpdateRequest,
} from "@/lib/api/types";

function invalidateTrainingProgrammes(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: workforceKeys.trainingProgrammes() });
  queryClient.invalidateQueries({ queryKey: workforceKeys.trainingProgrammesSettings() });
}

export function useTrainingProgrammesQuery() {
  return useQuery({
    queryKey: workforceKeys.trainingProgrammes(),
    queryFn: () => fetchTrainingProgrammes(false),
    staleTime: 5 * 60 * 1000,
  });
}

export function useTrainingProgrammesSettingsQuery(enabled = true) {
  return useQuery({
    queryKey: workforceKeys.trainingProgrammesSettings(),
    queryFn: () => fetchTrainingProgrammes(true),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useCreateTrainingProgrammeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TrainingProgrammeCreateRequest) => createTrainingProgramme(payload),
    onSuccess: () => invalidateTrainingProgrammes(queryClient),
  });
}

export function useUpdateTrainingProgrammeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: TrainingProgrammeUpdateRequest }) =>
      updateTrainingProgramme(id, data),
    onSuccess: () => invalidateTrainingProgrammes(queryClient),
  });
}

export function useDeleteTrainingProgrammeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTrainingProgramme(id),
    onSuccess: () => invalidateTrainingProgrammes(queryClient),
  });
}

export function useTrainingStatsQuery() {
  return useQuery({
    queryKey: [...workforceKeys.all, "training", "stats"],
    queryFn: fetchTrainingStats,
    staleTime: 30 * 1000,
  });
}

export function useNeverTrainedEmployeesQuery(query: TrainingNeverTrainedEmployeesQuery) {
  return useQuery({
    queryKey: workforceKeys.trainingNeverTrainedEmployees(query),
    queryFn: () => fetchNeverTrainedEmployees(query),
  });
}

export function useTrainingSessionsQuery(query: TrainingSessionListQuery) {
  return useQuery({
    queryKey: workforceKeys.trainingSessions(query),
    queryFn: () => fetchTrainingSessions(query),
  });
}

export function useTrainingEligibleEmployeesQuery(
  sessionId: string | null,
  query: TrainingEligibleEmployeesQuery,
  enabled = true
) {
  return useQuery({
    queryKey: workforceKeys.trainingEligibleEmployees(sessionId ?? "", query),
    queryFn: () => fetchTrainingEligibleEmployees(sessionId!, query),
    enabled: Boolean(sessionId) && enabled,
  });
}

export function useTrainingParticipantsQuery(
  sessionId: string | null,
  query: TrainingParticipantsListQuery = {},
  enabled = true
) {
  return useQuery({
    queryKey: workforceKeys.trainingParticipants(sessionId ?? "", query),
    queryFn: () => fetchTrainingParticipants(sessionId!, query),
    enabled: Boolean(sessionId) && enabled,
  });
}

function invalidateTrainingSessionDetail(
  queryClient: ReturnType<typeof useQueryClient>,
  sessionId: string
) {
  queryClient.invalidateQueries({
    queryKey: [...workforceKeys.all, "training", "sessions", sessionId],
  });
}

function invalidateTrainingSessions(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "training", "sessions"] });
  queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "training", "stats"] });
  queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "training", "never-trained-employees"] });
}

export function useCreateTrainingSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TrainingSessionCreateRequest) => createTrainingSession(payload),
    onSuccess: () => invalidateTrainingSessions(queryClient),
  });
}

export function useUpdateTrainingSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: TrainingSessionUpdateRequest }) =>
      updateTrainingSession(id, data),
    onSuccess: () => invalidateTrainingSessions(queryClient),
  });
}

export function useDeleteTrainingSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTrainingSession(id),
    onSuccess: () => invalidateTrainingSessions(queryClient),
  });
}

export function useAddTrainingParticipantsMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TrainingParticipantsAddRequest) => addTrainingParticipants(sessionId, payload),
    onSuccess: () => {
      invalidateTrainingSessions(queryClient);
      invalidateTrainingSessionDetail(queryClient, sessionId);
    },
  });
}

export function useUpdateTrainingParticipantsMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TrainingParticipantsUpdateRequest) =>
      updateTrainingParticipants(sessionId, payload),
    onSuccess: () => {
      invalidateTrainingSessions(queryClient);
      invalidateTrainingSessionDetail(queryClient, sessionId);
    },
  });
}

export function useCompleteTrainingSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => completeTrainingSession(sessionId),
    onSuccess: (_data, sessionId) => {
      invalidateTrainingSessions(queryClient);
      invalidateTrainingSessionDetail(queryClient, sessionId);
    },
  });
}

export function usePrintTrainingSessionsMutation() {
  return useMutation({
    mutationFn: (sessionIds: string[]) => printTrainingSessionsPdf(sessionIds),
  });
}

export function useReportTrainingMutation() {
  return useMutation({
    mutationFn: (sessionIds: string[]) => reportCompletedTraining({ session_ids: sessionIds }),
  });
}
