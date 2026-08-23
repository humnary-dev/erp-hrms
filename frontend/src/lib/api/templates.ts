import { apiFetch } from "./client";
import { TemplateDTO, TemplateUploadReq } from "./types";

export interface TemplateListParams {
  type?: string;
  is_current?: boolean;
  all_tenants?: boolean;
}

export async function fetchTemplates(params?: TemplateListParams): Promise<TemplateDTO[]> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.type) query.type = params.type;
  if (params?.is_current !== undefined) query.is_current = params.is_current;
  if (params?.all_tenants) query.all_tenants = true;

  return apiFetch<TemplateDTO[]>("/templates", { query });
}

export async function uploadTemplate(req: TemplateUploadReq): Promise<TemplateDTO> {
  const formData = new FormData();
  formData.append("file", req.file);
  formData.append("name", req.name);
  formData.append("type", req.type);
  if (req.other_name) formData.append("other_name", req.other_name);
  if (req.employment_contract_id) formData.append("employment_contract_id", req.employment_contract_id);
  if (req.termination_type) formData.append("termination_type", req.termination_type);

  return apiFetch<TemplateDTO>("/templates/upload", {
    method: "POST",
    body: formData,
    rawBody: true,
  });
}

export async function overrideTemplate(id: string, req: TemplateUploadReq): Promise<TemplateDTO> {
  const formData = new FormData();
  formData.append("file", req.file);
  formData.append("name", req.name);
  formData.append("type", req.type);
  if (req.other_name) formData.append("other_name", req.other_name);
  if (req.employment_contract_id) formData.append("employment_contract_id", req.employment_contract_id);
  if (req.termination_type) formData.append("termination_type", req.termination_type);

  return apiFetch<TemplateDTO>(`/templates/${id}/override`, {
    method: "POST",
    body: formData,
    rawBody: true,
  });
}

export async function deleteTemplate(id: string): Promise<void> {
  return apiFetch<void>(`/templates/${id}`, {
    method: "DELETE",
  });
}

export async function downloadTemplatePdf(id: string): Promise<{ download_url: string; filename: string }> {
  return apiFetch<{ download_url: string; filename: string }>(`/templates/${id}/download-pdf`);
}
