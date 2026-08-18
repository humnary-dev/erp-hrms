import { apiFetch } from "./client";
import { UserTableSettingDTO, SaveUserTableSettingRequest } from "./types";

const STORAGE_PREFIX = "hrms-table-columns-";

export function getStoredTableColumnVisibility(tableKey: string): Record<string, boolean> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${tableKey}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredTableColumnVisibility(tableKey: string, visibility: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${tableKey}`, JSON.stringify(visibility));
  } catch {
    // ignore quota errors
  }
}

export function removeStoredTableColumnVisibility(tableKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${tableKey}`);
  } catch {
    // ignore
  }
}

export async function fetchUserTableSetting(tableKey: string): Promise<UserTableSettingDTO | null> {
  const res = await apiFetch<{ data: UserTableSettingDTO | null }>(
    `/user-settings/table-columns?table_key=${encodeURIComponent(tableKey)}`
  );
  return res.data;
}

export async function saveUserTableSetting(payload: SaveUserTableSettingRequest): Promise<UserTableSettingDTO> {
  // Sync to local storage immediately
  const visMap: Record<string, boolean> = {};
  payload.visible_columns.forEach((colId) => {
    visMap[colId] = true;
  });
  payload.hidden_columns.forEach((colId) => {
    visMap[colId] = false;
  });
  setStoredTableColumnVisibility(payload.table_key, visMap);

  const res = await apiFetch<{ data: UserTableSettingDTO }>("/user-settings/table-columns", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function resetUserTableSetting(tableKey: string): Promise<boolean> {
  removeStoredTableColumnVisibility(tableKey);

  const res = await apiFetch<{ success: boolean }>(
    `/user-settings/table-columns?table_key=${encodeURIComponent(tableKey)}`,
    {
      method: "DELETE",
    }
  );
  return res.success;
}
