import { apiFetch } from "./client";
import type { Locale } from "@/i18n/config";
import type { UpdateUserProfileRequest, UserAvatarUrlDTO, UserProfileDTO } from "./types";

const PREF_BASE_URL = "/api/v1/workforce/user-preferences";

export interface LanguagePreferenceResponse {
  preferred_language: string;
}

/** Fetch the current user's preferred language from the server. */
export async function fetchLanguagePreference(): Promise<LanguagePreferenceResponse> {
  return apiFetch<LanguagePreferenceResponse>("/language", {
    method: "GET",
    baseUrl: PREF_BASE_URL,
  });
}

/** Persist the user's language preference to the server. Best-effort — the client-side
 *  Zustand store is the immediate source of truth; this call syncs it server-side so
 *  the preference survives across browsers/devices and is returned on next login. */
export async function saveLanguagePreference(locale: Locale): Promise<LanguagePreferenceResponse> {
  return apiFetch<LanguagePreferenceResponse>("/language", {
    method: "PUT",
    body: { preferred_language: locale },
    baseUrl: PREF_BASE_URL,
  });
}

// --- /users/me — self-service profile + preferences (default base URL is /api/v1/workforce) ---

/** Fetch the authenticated user's profile + preferences (display name, language, rows-per-page,
 *  avatar presence). */
export async function fetchMe(): Promise<UserProfileDTO> {
  return apiFetch<UserProfileDTO>("/users/me", { method: "GET" });
}

/** Partially update the authenticated user's profile. Only fields present in `payload` are
 *  written server-side (undefined = leave unchanged). Returns the refreshed profile. */
export async function updateMe(payload: UpdateUserProfileRequest): Promise<UserProfileDTO> {
  return apiFetch<UserProfileDTO>("/users/me", { method: "PATCH", body: payload });
}

/** Upload the authenticated user's account avatar (multipart). Stored as an object key on
 *  users.avatar_url; reads go through fetchUserAvatarUrl which returns a short-lived presigned
 *  URL. Mirrors uploadEmployeePhoto. */
export async function uploadUserAvatar(file: File): Promise<{ id: string }> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<{ id: string }>("/users/me/avatar", {
    method: "POST",
    body: form,
    rawBody: true,
  });
}

/** Get a presigned download URL for the authenticated user's avatar (30s expiry). 404 if the
 *  user has no avatar — callers gate this query on `has_avatar` from useMeQuery. */
export async function fetchUserAvatarUrl(): Promise<UserAvatarUrlDTO> {
  return apiFetch<UserAvatarUrlDTO>("/users/me/avatar", { method: "GET" });
}