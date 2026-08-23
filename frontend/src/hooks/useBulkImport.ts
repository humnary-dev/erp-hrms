import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/client";
import { fetchBulkImportStatus, startBulkImport } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";

const TERMINAL_STATUSES = new Set(["COMPLETED", "SUCCEEDED", "FAILED", "ERROR", "PARTIAL", "PARTIAL_SUCCESS"]);

export function useStartBulkImportMutation() {
  return useMutation({
    mutationFn: (file: File) => startBulkImport(file),
  });
}

/** Polls GET /employees/bulk-import/:jobId every 2s until the job reaches a terminal status.
 *  Status strings aren't a closed enum in the Go DTO (BulkImportStatusRes.Status is a plain
 *  string) — TERMINAL_STATUSES is a best-effort guess at the vocabulary; anything not recognized
 *  keeps polling, which fails safe (never stops showing progress) rather than fails loud. */
export function useBulkImportStatusQuery(jobId: string | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: workforceKeys.bulkImportStatus(jobId ?? ""),
    queryFn: () => fetchBulkImportStatus(jobId as string),
    enabled: jobId !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status && TERMINAL_STATUSES.has(status.toUpperCase())) {
        queryClient.invalidateQueries({ queryKey: workforceKeys.employeeLists() });
        return false;
      }
      return 2000;
    },
  });
}

/** True if the error is the backend's bulk-import rate limit (internal/ratelimit: 1 job per tenant
 *  per 5 minutes). GoFrame's default HandlerResponse maps business errors to HTTP 200 with the
 *  error code embedded in the envelope (confirmed live against the Phase 4 backend — RBAC/auth
 *  errors behave the same way), so this checks the ApiError's own `code`/`status`/message rather
 *  than assuming a 429 status line. */
export function isRateLimitError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  return err.status === 429 || /rate.?limit/i.test(err.message);
}
