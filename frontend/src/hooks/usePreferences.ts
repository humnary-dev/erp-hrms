import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/client";
import {
  fetchMe,
  updateMe,
  fetchUserAvatarUrl,
  uploadUserAvatar,
} from "@/lib/api/userPreferences";
import type { UpdateUserProfileRequest } from "@/lib/api/types";
import { authKeys } from "@/lib/api/queryKeys";

/** The authenticated user's profile + preferences. Used by the Preferences page (all four
 *  fields) and by WorkforceTable (rows_per_page). */
export function useMeQuery() {
  return useQuery({
    queryKey: authKeys.me(),
    queryFn: fetchMe,
    staleTime: 60_000,
  });
}

/** Partial update of the authenticated user's profile. Updates the ["auth","me"] cache in place
 *  (rather than refetching) so callers see their change immediately, mirroring
 *  useSaveUserTableSettingMutation's setQueryData approach. */
export function useUpdateMeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateUserProfileRequest) => updateMe(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(authKeys.me(), data);
    },
  });
}

/** Presigned avatar URL, refetched well inside the backend's 30s presign expiry so an on-screen
 *  avatar never visibly expires. Enabled only when `hasAvatar` is true (the backend 404s the
 *  no-avatar case). Mirrors useEmployeePhotoUrlQuery. */
export function useUserAvatarUrlQuery(hasAvatar: boolean) {
  return useQuery({
    queryKey: authKeys.avatarUrl(),
    queryFn: fetchUserAvatarUrl,
    enabled: hasAvatar,
    staleTime: 15_000,
    refetchInterval: 20_000,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 401)) return false;
      return failureCount < 3;
    },
  });
}

/** Upload a new account avatar. Invalidates the profile (has_avatar flips to true) and the
 *  presigned-URL query so the new image shows immediately. */
export function useUploadUserAvatarMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadUserAvatar(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authKeys.me() });
      queryClient.invalidateQueries({ queryKey: authKeys.avatarUrl() });
    },
  });
}