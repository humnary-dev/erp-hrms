import { getAccessToken, getRefreshToken, getTenantId, getUserRole, setAccessToken, setRefreshToken } from "./session";
import { useConnectionStore } from "@/store/useConnectionStore";

/**
 * GoFrame's default response middleware wraps every handler result as
 * { code, message, data }, with `code` following gcode conventions (0 = OK).
 * See backend/internal/middleware (auth/response middleware is still unbuilt —
 * todos/MOD-01_HRM_Workforce_backend.md Phase 2) — this is the shape the
 * backend team has standardized on for every other GoFrame service in this org.
 */
interface GoFrameEnvelope<T> {
  code: number;
  message: string;
  data: T;
}

export class ApiError extends Error {
  code: number;
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, code: number, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1/workforce";
/** /api/v1/auth is a sibling route group to /api/v1/workforce (api/v1/auth/auth.go), not nested
 *  under it — login/refresh/logout requests need this instead of the workforce-prefixed default. */
const AUTH_BASE_URL = "/api/v1/auth";


export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  /** Timeout in ms. Default 10000ms (10s). Set to 0 to disable. */
  timeoutMs?: number;
  /** Skip the automatic 401 -> refresh -> retry cycle (used by the refresh call itself, and by
   *  every /auth/* call — a 401 from /auth/login itself means "wrong credentials", not "expired
   *  token", so it must never trigger a refresh attempt). */
  skipAuthRetry?: boolean;
  /**
   * Pass `body` straight to fetch() without JSON.stringify()-ing it and without forcing
   * Content-Type: application/json — needed for multipart/form-data uploads (bulk import, document
   * upload, disciplinary scan upload), where `body` is a FormData and the browser must set its own
   * Content-Type with the multipart boundary.
   */
  rawBody?: boolean;
  /** Override API_BASE_URL for this call — only /api/v1/auth/* (src/lib/api/auth.ts) uses this. */
  baseUrl?: string;
}

function buildUrl(path: string, query?: ApiFetchOptions["query"], baseUrl: string = API_BASE_URL): string {
  // fetch() always needs an absolute URL, even server-side. When baseUrl is already absolute (a
  // real backend origin) this base is ignored by URL(); when it's relative (default, MSW-mocked)
  // this resolves against a placeholder origin — MSW's path-pattern handlers match on pathname
  // regardless of origin.
  const origin = typeof window === "undefined" ? (process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "http://localhost:3000") : window.location.origin;
  const url = new URL(baseUrl + path, origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    // Real rotation (internal/logic/auth.Refresh): the presented refresh token is revoked the
    // instant a new one is issued, so the rotated refresh_token must be persisted here too — reuse
    // the old one your next 401 would call this same rotate-away token.
    const res = await apiFetch<{ access_token: string; refresh_token: string }>("/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      baseUrl: AUTH_BASE_URL,
      skipAuthRetry: true,
    });
    setAccessToken(res.access_token);
    setRefreshToken(res.refresh_token);
    return res.access_token;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { query, body, skipAuthRetry, rawBody, headers, baseUrl, timeoutMs = 10000, signal, ...rest } = options;

  const requestHeaders = new Headers(headers);
  if (!rawBody) requestHeaders.set("Content-Type", "application/json");
  // X-Tenant-ID is a legacy holdover from before real auth landed: the live backend resolves
  // tenant exclusively from the JWT's tenant_id claim (internal/middleware/tenant.go) and never
  // reads this header. Left in place — harmless, and useful if a pre-auth endpoint ever needs it —
  // but it is NOT what makes multi-tenant isolation work against the real backend; the bearer token
  // is what matters now.
  requestHeaders.set("X-Tenant-ID", getTenantId());
  // Dev-only affordance with no effect on the real backend, which derives role exclusively from the
  // JWT's role claim (internal/middleware/auth.go). Left for the (now-retired) MSW mock handlers,
  // which still read it when NEXT_PUBLIC_API_MOCKING=enabled.
  requestHeaders.set("X-Dev-Role", getUserRole());
  const accessToken = getAccessToken();
  if (accessToken) requestHeaders.set("Authorization", `Bearer ${accessToken}`);

  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  if (timeoutMs > 0) {
    timeoutId = setTimeout(() => controller.abort(new Error("Request timed out")), timeoutMs);
  }
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(signal.reason));
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query, baseUrl), {
      ...rest,
      headers: requestHeaders,
      body: rawBody ? (body as BodyInit | undefined) : body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (fetchErr: unknown) {
    if (timeoutId) clearTimeout(timeoutId);
    const errMsg = fetchErr instanceof Error ? fetchErr.message : "Network request failed";
    // Flip disconnected state immediately on network / timeout errors
    if (typeof window !== "undefined") {
      useConnectionStore.getState().setDisconnected(true, errMsg);
    }
    throw new ApiError(
      errMsg || "Unable to reach the server. Please check your network connection.",
      -1,
      0
    );
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  // 502/503/504 Bad Gateway or Service Unavailable signals server down
  if (response.status >= 502 && response.status <= 504) {
    if (typeof window !== "undefined") {
      useConnectionStore.getState().setDisconnected(true, `Server returned HTTP ${response.status}`);
    }
  }

  const envelope = (await response.json().catch(() => null)) as GoFrameEnvelope<T> | null;

  // Expired access token: rotate once via refresh token, then retry the original request.
  // GoFrame reports "invalid or expired token" via HTTP 200 with `code: 401` in the envelope
  // body, not a real HTTP 401 status — so both signals need checking, not just response.status.
  if ((response.status === 401 || envelope?.code === 401) && !skipAuthRetry) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiFetch<T>(path, { ...options, skipAuthRetry: true });
    }
  }

  if (!response.ok || !envelope || envelope.code !== 0) {
    const fieldErrors = envelope && typeof envelope.data === "object" && envelope.data !== null && "field_errors" in envelope.data
      ? (envelope.data as { field_errors?: Record<string, string> }).field_errors
      : undefined;
    throw new ApiError(
      envelope?.message ?? `Request failed with status ${response.status}`,
      envelope?.code ?? response.status,
      response.status,
      fieldErrors
    );
  }

  // If server responded cleanly and was previously disconnected, recover state
  if (typeof window !== "undefined" && useConnectionStore.getState().isDisconnected) {
    useConnectionStore.getState().onHeartbeatSuccess();
  }

  return envelope.data;
}
