import { apiFetch } from "./client";
import { UserTableSettingDTO, SaveUserTableSettingRequest } from "./types";

export async function fetchUserTableSetting(tableKey: string): Promise<UserTableSettingDTO | null> {
  const res = await apiFetch<{ data: UserTableSettingDTO | null }>(
    `/user-settings/table-columns?table_key=${encodeURIComponent(tableKey)}`
  );
  return res.data;
}

export async function saveUserTableSetting(payload: SaveUserTableSettingRequest): Promise<UserTableSettingDTO> {
  const res = await apiFetch<{ data: UserTableSettingDTO }>("/user-settings/table-columns", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function resetUserTableSetting(tableKey: string): Promise<boolean> {
  const res = await apiFetch<{ success: boolean }>(
    `/user-settings/table-columns?table_key=${encodeURIComponent(tableKey)}`,
    {
      method: "DELETE",
    }
  );
  return res.success;
}
