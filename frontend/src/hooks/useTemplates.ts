import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { workforceKeys } from "@/lib/api/queryKeys";
import {
  fetchTemplates,
  uploadTemplate,
  overrideTemplate,
  deleteTemplate,
  downloadTemplatePdf,
  TemplateListParams,
} from "@/lib/api/templates";
import { TemplateUploadReq } from "@/lib/api/types";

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
    mutationFn: ({ id, req }: { id: string; req: TemplateUploadReq }) => overrideTemplate(id, req),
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

export function useDownloadTemplatePdfMutation() {
  return useMutation({
    mutationFn: (id: string) => downloadTemplatePdf(id),
    onSuccess: (data) => {
      if (data.download_url) {
        window.open(data.download_url, "_blank");
      }
    },
  });
}
