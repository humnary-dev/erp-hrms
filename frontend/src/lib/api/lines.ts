import { apiFetch } from "./client";
import { RefBriefDTO } from "./masterData";

export interface ProductionLineDTO {
  id: string;
  code: string;
  name: string;
  section?: string;
  plant_id: string;
  plant?: RefBriefDTO;
  department_id: string;
  department?: RefBriefDTO;
  display_order_no: number;
  is_active: boolean;
}

export async function fetchProductionLines(plantId?: string, departmentId?: string): Promise<ProductionLineDTO[]> {
  const query: Record<string, string> = {};
  if (plantId) query.plant_id = plantId;
  if (departmentId) query.department_id = departmentId;

  const res = await apiFetch<{ data: ProductionLineDTO[] }>("/org/lines", { query });
  return res.data ?? [];
}

export async function createProductionLine(data: {
  code: string;
  name: string;
  plant_id: string;
  department_id: string;
  section?: string;
  display_order_no?: number;
  is_active?: boolean;
}): Promise<{ id: string }> {
  return apiFetch<{ id: string }>("/org/lines", {
    method: "POST",
    body: data,
  });
}

export async function updateProductionLine(
  id: string,
  data: {
    code?: string;
    name?: string;
    plant_id?: string;
    department_id?: string;
    section?: string;
    display_order_no?: number;
    is_active?: boolean;
  }
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/org/lines/${id}`, {
    method: "PATCH",
    body: data,
  });
}

export async function deleteProductionLine(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/org/lines/${id}`, {
    method: "DELETE",
  });
}
