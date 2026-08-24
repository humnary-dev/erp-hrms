import { useConnectionStore } from "@/store/useConnectionStore";

export interface HealthzResponse {
  status: "ok" | "degraded" | string;
  db_connected?: boolean;
  migration_version?: number;
  migration_dirty?: boolean;
}

const HEALTH_TIMEOUT_MS = 4000;

/**
 * Directly checks the root `/healthz` endpoint with a timeout.
 * Does not use apiFetch() to avoid circular error hooks and to keep the probe lightweight.
 */
export async function checkServerHealth(): Promise<boolean> {
  const store = useConnectionStore.getState();
  store.setIsChecking(true);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

  try {
    const origin = typeof window === "undefined" ? (process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "http://localhost:3000") : window.location.origin;
    const response = await fetch(`${origin}/healthz`, {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      store.onHeartbeatFailure(`Healthcheck returned HTTP ${response.status}`);
      return false;
    }

    const data = await response.json().catch(() => null);
    // GoFrame response envelope or direct struct
    const payload = data && typeof data === "object" && "data" in data ? (data.data as HealthzResponse) : (data as HealthzResponse | null);

    if (payload && payload.status === "ok") {
      store.onHeartbeatSuccess();
      return true;
    }

    if (payload && payload.status === "degraded") {
      store.onHeartbeatFailure(
        payload.db_connected === false ? "Database unreachable" : "Server degraded"
      );
      return false;
    }

    store.onHeartbeatFailure("Invalid healthcheck response shape");
    return false;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    const message = err instanceof Error ? err.message : "Healthcheck failed";
    store.onHeartbeatFailure(message);
    return false;
  }
}
