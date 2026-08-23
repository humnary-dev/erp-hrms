import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  fetchTemplates,
  uploadTemplate,
  overrideTemplate,
  replaceTemplateFile,
  deleteTemplate,
  downloadTemplatePdf,
  downloadTemplateOriginal,
  TemplateListParams,
} from "@/lib/api/templates";
import { TemplateOverrideReq, TemplateReplaceFileReq, TemplateUploadReq } from "@/lib/api/types";

export function useTemplatesQuery(params?: TemplateListParams) {
  return useQuery({
    queryKey: workforceKeys.templates(params),
    queryFn: () => fetchTemplates(params),
    staleTime: 30 * 1000,
  });
}

export function useUploadTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (req: TemplateUploadReq) => uploadTemplate(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useOverrideTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req: TemplateOverrideReq }) => overrideTemplate(id, req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useReplaceTemplateFileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, req }: { id: string; req: TemplateReplaceFileReq }) => replaceTemplateFile(id, req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

export function useDeleteTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });
}

// Does not window.open() itself — the caller opens a blank tab synchronously at click-time and
// navigates it once this resolves, so the browser's popup blocker doesn't treat a post-await
// window.open() as an unsolicited popup (see ContractHistoryTab.tsx's handlePrint for the same
// pattern and why).
export function useDownloadTemplatePdfMutation() {
  return useMutation({
    mutationFn: (id: string) => downloadTemplatePdf(id),
  });
}

// Same no-window.open()-itself contract as useDownloadTemplatePdfMutation above.
export function useDownloadTemplateOriginalMutation() {
  return useMutation({
    mutationFn: (id: string) => downloadTemplateOriginal(id),
  });
}
