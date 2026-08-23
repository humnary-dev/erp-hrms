import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/client";
import { fetchEmployeePhotoUrl, uploadEmployeePhoto } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";

/**
 * GET /employees/:id/photo returns a presigned URL capped at 30s (§8) — same constraint
 * DocumentVaultTab's previewer works around, but here the photo needs to look like a normal,
 * always-on avatar rather than an explicit "click to reveal" preview. refetchInterval well inside
 * the 30s window keeps the <img src> transparently fresh without the viewer ever noticing an
 * expiry. `hasPhoto` should be `!!employee.photoUrl` — an employee with no uploaded photo has
 * nothing to presign, and the backend 404s that case rather than returning an empty URL.
 */
export function useEmployeePhotoUrlQuery(employeeId: string | null, hasPhoto: boolean) {
  return useQuery({
    queryKey: workforceKeys.employeePhoto(employeeId ?? ""),
    queryFn: () => fetchEmployeePhotoUrl(employeeId as string),
    enabled: employeeId !== null && hasPhoto,
    staleTime: 15_000,
    refetchInterval: 20_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 401)) return false;
      return failureCount < 3;
    },
  });
}

export function useUploadEmployeePhotoMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, file }: { employeeId: string; file: File }) => uploadEmployeePhoto(employeeId, file),
    onSuccess: (_result, { employeeId }) => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeDetail(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeePhoto(employeeId) });
      queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
    },
  });
}
