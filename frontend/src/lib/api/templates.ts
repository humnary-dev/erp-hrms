import { apiFetch } from "./client";
import { TemplateDTO, TemplateOverrideReq, TemplateReplaceFileReq, TemplateUploadReq } from "./types";

export interface TemplateListParams {
  type?: string;
  all_tenants?: boolean;
}

// GET /templates (tenant-scoped) or GET /admin/templates (SYSTEM_ADMIN cross-tenant) — two
// distinct backend routes, not one route with an `all_tenants` query param.
export async function fetchTemplates(params?: TemplateListParams): Promise<TemplateDTO[]> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (params?.type) query.type = params.type;

  const path = params?.all_tenants ? "/admin/templates" : "/templates";
  const res = await apiFetch<{ data: TemplateDTO[] }>(path, { query });
  return res.data;
}

export async function uploadTemplate(req: TemplateUploadReq): Promise<{ id: string }> {
  const formData = new FormData();
  formData.append("file", req.file);
  formData.append("name", req.name);
  formData.append("type", req.type);
  if (req.other_name) formData.append("other_name", req.other_name);
  if (req.termination_type) formData.append("termination_type", req.termination_type);

  return apiFetch<{ id: string }>("/templates", {
    method: "POST",
    body: formData,
    rawBody: true,
  });
}

// SYSTEM_ADMIN only — there is no tenant-facing override route; a tenant "replaces" its own
// template by re-uploading for the same slot, which supersedes automatically.
export async function overrideTemplate(id: string, req: TemplateOverrideReq): Promise<{ id: string }> {
  const formData = new FormData();
  formData.append("file", req.file);
  if (req.name) formData.append("name", req.name);
  if (req.other_name) formData.append("other_name", req.other_name);

  return apiFetch<{ id: string }>(`/admin/templates/${id}/override`, {
    method: "POST",
    body: formData,
    rawBody: true,
  });
}

// Replaces an existing template's file in place (same row, same id) — how a tenant fixes/updates
// a template's own content. Contrast uploadTemplate, which always creates a new row; use that to
// create a genuinely new version instead.
export async function replaceTemplateFile(id: string, req: TemplateReplaceFileReq): Promise<{ id: string }> {
  const formData = new FormData();
  formData.append("file", req.file);
  if (req.name) formData.append("name", req.name);
  if (req.other_name) formData.append("other_name", req.other_name);

  return apiFetch<{ id: string }>(`/templates/${id}/file`, {
    method: "POST",
    body: formData,
    rawBody: true,
  });
}

export async function deleteTemplate(id: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/templates/${id}`, {
    method: "DELETE",
  });
}

export async function downloadTemplatePdf(id: string): Promise<{ url: string; expires_in_seconds: number }> {
  return apiFetch<{ url: string; expires_in_seconds: number }>(`/templates/${id}/pdf`);
}

// The original .doc/.docx/.odt as uploaded — this, not the read-only PDF, is what you edit and
// re-upload to update a template's content (re-uploading for the same slot supersedes it).
export async function downloadTemplateOriginal(id: string): Promise<{ url: string; expires_in_seconds: number }> {
  return apiFetch<{ url: string; expires_in_seconds: number }>(`/templates/${id}/download`);
}
