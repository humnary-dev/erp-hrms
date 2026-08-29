import { apiFetch } from "./client";
import {
  PlantNotificationRulesResponse,
  SavePlantNotificationRulesRequest,
} from "./types";

export async function fetchPlantNotificationRules(
  plantId: string
): Promise<PlantNotificationRulesResponse> {
  return apiFetch<PlantNotificationRulesResponse>(`/plants/${plantId}/notification-rules`);
}

export async function savePlantNotificationRules(
  plantId: string,
  payload: SavePlantNotificationRulesRequest
): Promise<{ plant_id: string; success: boolean }> {
  return apiFetch<{ plant_id: string; success: boolean }>(
    `/plants/${plantId}/notification-rules`,
    {
      method: "PUT",
      body: payload,
    }
  );
}
