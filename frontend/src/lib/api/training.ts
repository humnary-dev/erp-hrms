import { apiFetch } from "./client";
import {
  PaginatedDTO,
  TrainingEligibleEmployeeDTO,
  TrainingEligibleEmployeesQuery,
  TrainingNeverTrainedEmployeesQuery,
  TrainingParticipantsAddRequest,
  TrainingParticipantsAddResponse,
  TrainingParticipantsListQuery,
  TrainingParticipantsUpdateRequest,
  TrainingParticipantsUpdateResponse,
  TrainingParticipantDTO,
  TrainingProgrammeCreateRequest,
  TrainingProgrammeDTO,
  TrainingProgrammeUpdateRequest,
  TrainingSessionCreateRequest,
  TrainingSessionListItemDTO,
  TrainingSessionListQuery,
  TrainingSessionPrintPdfResponse,
  TrainingSessionUpdateRequest,
  TrainingReportRequest,
  TrainingReportResponse,
  TrainingStatsDTO,
} from "./types";

export async function fetchTrainingProgrammes(includeInactive = false) {
  const result = await apiFetch<{ data: TrainingProgrammeDTO[] }>("/training/programmes", {
    query: includeInactive ? { include_inactive: true } : undefined,
  });
  return result.data ?? [];
}

export async function createTrainingProgramme(payload: TrainingProgrammeCreateRequest) {
  return apiFetch<{ id: string }>("/training/programmes", { method: "POST", body: payload });
}

export async function updateTrainingProgramme(id: string, payload: TrainingProgrammeUpdateRequest) {
  await apiFetch(`/training/programmes/${id}`, { method: "PATCH", body: payload });
}

export async function deleteTrainingProgramme(id: string) {
  await apiFetch(`/training/programmes/${id}`, { method: "DELETE" });
}

export async function fetchTrainingStats() {
  return apiFetch<TrainingStatsDTO>("/training/stats");
}

export async function fetchNeverTrainedEmployees(query: TrainingNeverTrainedEmployeesQuery = {}) {
  const result = await apiFetch<PaginatedDTO<TrainingEligibleEmployeeDTO>>("/training/never-trained-employees", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function fetchTrainingSessions(query: TrainingSessionListQuery = {}) {
  const result = await apiFetch<PaginatedDTO<TrainingSessionListItemDTO>>("/training/sessions", {
    query: query as Record<string, string | number | boolean | undefined>,
  });
  return { items: result.data ?? [], meta: result.meta };
}

export async function createTrainingSession(payload: TrainingSessionCreateRequest) {
  const result = await apiFetch<{ data: TrainingSessionListItemDTO }>("/training/sessions", {
    method: "POST",
    body: payload,
  });
  return result.data;
}

export async function updateTrainingSession(id: string, payload: TrainingSessionUpdateRequest) {
  const result = await apiFetch<{ data: TrainingSessionListItemDTO }>(`/training/sessions/${id}`, {
    method: "PATCH",
    body: payload,
  });
  return result.data;
}

export async function deleteTrainingSession(id: string) {
  await apiFetch(`/training/sessions/${id}`, { method: "DELETE" });
}

export async function fetchTrainingEligibleEmployees(
  sessionId: string,
  query: TrainingEligibleEmployeesQuery = {}
) {
  const result = await apiFetch<PaginatedDTO<TrainingEligibleEmployeeDTO>>(
    `/training/sessions/${sessionId}/eligible-employees`,
    { query: query as Record<string, string | number | boolean | undefined> }
  );
  return { items: result.data ?? [], meta: result.meta };
}

export async function fetchTrainingParticipants(
  sessionId: string,
  query: TrainingParticipantsListQuery = {}
) {
  const result = await apiFetch<PaginatedDTO<TrainingParticipantDTO>>(
    `/training/sessions/${sessionId}/participants`,
    { query: query as Record<string, string | number | boolean | undefined> }
  );
  return { items: result.data ?? [], meta: result.meta };
}

export async function addTrainingParticipants(sessionId: string, payload: TrainingParticipantsAddRequest) {
  return apiFetch<TrainingParticipantsAddResponse>(`/training/sessions/${sessionId}/participants`, {
    method: "POST",
    body: payload,
  });
}

export async function updateTrainingParticipants(
  sessionId: string,
  payload: TrainingParticipantsUpdateRequest
) {
  return apiFetch<TrainingParticipantsUpdateResponse>(`/training/sessions/${sessionId}/participants`, {
    method: "PATCH",
    body: payload,
  });
}

export async function completeTrainingSession(sessionId: string) {
  const result = await apiFetch<{ data: TrainingSessionListItemDTO }>(
    `/training/sessions/${sessionId}/complete`,
    { method: "POST" }
  );
  return result.data;
}

export async function printTrainingSessionsPdf(sessionIds: string[]) {
  return apiFetch<TrainingSessionPrintPdfResponse>("/training/sessions/print", {
    method: "POST",
    body: { session_ids: sessionIds },
  });
}

export async function reportCompletedTraining(payload: TrainingReportRequest) {
  return apiFetch<TrainingReportResponse>("/training/report", {
    method: "POST",
    body: payload,
  });
}
