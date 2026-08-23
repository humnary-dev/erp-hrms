import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchDuplicateQueue, resolveDuplicate } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";

export function useDuplicateQueueQuery(page: number) {
  return useQuery({
    queryKey: workforceKeys.duplicates(page),
    queryFn: () => fetchDuplicateQueue({ page, page_size: 50 }),
  });
}

export function useResolveDuplicateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, resolution, notes }: { id: string; resolution: "MERGED" | "DISMISSED"; notes?: string }) =>
      resolveDuplicate(id, resolution, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...workforceKeys.all, "duplicates"] });
    },
  });
}
