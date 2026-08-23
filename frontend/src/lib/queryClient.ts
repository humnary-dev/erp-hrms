import { QueryClient, defaultShouldDehydrateQuery } from "@tanstack/react-query";
import { cache } from "react";
import { ApiError } from "@/lib/api/client";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
        // client.ts's apiFetch already does its own 401 -> refresh -> retry-once cycle internally;
        // a 401 that reaches here means that already happened and failed (no refresh token
        // available, or the refresh call itself was rejected). Retrying again at this layer can't
        // succeed — it can only add React Query's default exponential backoff (~1s+2s+4s ≈ 7s) of
        // pure dead time per query, and with several queries in flight on one page (the workforce
        // view fires ~6), a single expired token turns into several seconds of visible hang that
        // reads as "the app is slow" rather than "the session expired." Every other error still
        // gets the default retry behavior.
        //
        // Checks error.code, not error.status: GoFrame reports "invalid or expired token" via
        // HTTP 200 with `code: 401` in the envelope body, so client.ts's ApiError carries the real
        // 401 in `code` while `status` holds the raw (misleadingly-200) HTTP status.
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.code === 401) return false;
          return failureCount < 3;
        },
      },
      dehydrate: {
        shouldDehydrateQuery: (query) => defaultShouldDehydrateQuery(query) || query.state.status === "pending",
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/** One QueryClient per server request (via React's request-scoped cache), one singleton in the browser. */
export const getQueryClient = cache(() => {
  if (typeof window === "undefined") return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
});
