import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addTrainingParticipants,
  createTrainingProgramme,
  createTrainingSession,
  deleteTrainingProgramme,
  deleteTrainingSession,
  fetchTrainingEligibleEmployees,
  fetchTrainingProgrammes,
  fetchTrainingSessions,
  printTrainingSessionsPdf,
  updateTrainingProgramme,
  updateTrainingSession,
} from "@/lib/api/training";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  TrainingEligibleEmployeesQuery,
  TrainingParticipantsAddRequest,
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

function invalidateTrainingSessions(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "training", "sessions"] });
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
      queryClient.invalidateQueries({
        queryKey: [...workforceKeys.all, "training", "sessions", sessionId, "eligible-employees"],
      });
    },
  });
}

export function usePrintTrainingSessionsMutation() {
  return useMutation({
    mutationFn: (sessionIds: string[]) => printTrainingSessionsPdf(sessionIds),
  });
}
