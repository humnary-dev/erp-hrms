import { apiFetch } from "./client";
import { LoginRequest, LoginResponse, RefreshResponse, ResolveOrgsRequest, ResolveOrgsResponse } from "./types";

const AUTH_BASE_URL = "/api/v1/auth";

export async function resolveOrgs(payload: ResolveOrgsRequest): Promise<ResolveOrgsResponse> {
  return apiFetch<ResolveOrgsResponse>("/orgs", { method: "POST", body: payload, baseUrl: AUTH_BASE_URL, skipAuthRetry: true });
}

export async function login(payload: LoginRequest): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/login", { method: "POST", body: payload, baseUrl: AUTH_BASE_URL, skipAuthRetry: true });
}

/** Not used by the automatic 401-retry cycle (client.ts's own refreshAccessToken calls the raw
 *  endpoint directly to avoid a session.ts <-> auth.ts import cycle) — exposed for anything that
 *  wants to force a rotation explicitly. */
export async function refreshTokens(refreshToken: string): Promise<RefreshResponse> {
  return apiFetch<RefreshResponse>("/refresh", {
    method: "POST",
    body: { refresh_token: refreshToken },
    baseUrl: AUTH_BASE_URL,
    skipAuthRetry: true,
  });
}

export async function logout(refreshToken: string): Promise<void> {
  await apiFetch<Record<string, never>>("/logout", {
    method: "POST",
    body: { refresh_token: refreshToken },
    baseUrl: AUTH_BASE_URL,
    skipAuthRetry: true,
  });
}
