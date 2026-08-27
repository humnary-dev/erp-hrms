import { UserRole } from "@/lib/rbac";
import { LoginResponse } from "./types";

const LOCALE_STORAGE_KEY = "hrms-locale-storage";

/**
 * Two ways to get a session, both real against the live backend now:
 *
 * 1. Real login (POST /api/v1/auth/login via src/lib/api/auth.ts's login(), called from
 *    /login) — issues a real access+refresh token pair (internal/logic/auth.Login) backed by a
 *    real users.password_hash row. applyLoginSession() below stores both tokens, the resolved
 *    tenant_id, and the user's display name/role. client.ts's refreshAccessToken() transparently
 *    rotates the pair on a 401 — no more "re-mint and paste every 15 minutes."
 *
 * 2. Dev-role-switching (the Header's role `<select>` + "Dev JWT" paste box) — mint one with
 *    (from `backend/`): JWT_SECRET=dev_insecure_secret_change_me go run ./hack/dev-token -role
 *    HR_ADMIN. Kept as-is: real login only has seed passwords for two of the seven roles
 *    (dev_seed.sql's HR_ADMIN/SYSTEM_ADMIN users), so QA-testing the other five roles still goes
 *    through hack/dev-token until they get real seeded accounts too. Switching roles via this
 *    path has no refresh token (dev-token-minted, not login-issued), so it can't auto-renew past
 *    its own 15-minute expiry — that's an accepted trade-off for a tool whose whole point is
 *    instant role-swapping, not a durable session.
 */

const DEV_ACCESS_TOKEN_KEY = "hrms.devAccessToken";
const REFRESH_TOKEN_KEY = "hrms.refreshToken";
const TENANT_ID_KEY = "hrms.tenantId";
const USER_DISPLAY_KEY = "hrms.userDisplay";
const DEV_ROLE_KEY = "hrms.devRole";
/** Per-role override tokens the dev has manually pasted (see Header's token paste box), so a fresh
 *  re-mint doesn't require rebuilding .env.local mid-session. Keyed by role, persisted so a reload
 *  doesn't lose them. */
const DEV_ROLE_TOKEN_OVERRIDES_KEY = "hrms.devRoleTokenOverrides";
/** Set by clearSession(), cleared by anything that establishes a session again
 *  (setAccessToken/setUserRole). Exists because getAccessToken()'s final fallback reads straight
 *  from `process.env.NEXT_PUBLIC_DEV_TOKEN_*`, which — unlike localStorage — can't be cleared at
 *  runtime; without this flag, clicking Logout while a dev-token env var is configured would clear
 *  localStorage but the very next getAccessToken() call would silently fall through to that env
 *  var and re-authenticate the user, making Logout a no-op. */
const LOGGED_OUT_KEY = "hrms.loggedOut";

const roleListeners: Set<(role: UserRole) => void> = new Set();

// One env var per role, referenced explicitly (not via a dynamic `process.env[key]` lookup) because
// Next.js only statically inlines NEXT_PUBLIC_* vars it can see as literal `process.env.X`
// references at build time — a computed key would always read as undefined in the browser bundle.
const ROLE_TOKEN_ENV: Record<UserRole, string | undefined> = {
  HR_ADMIN: process.env.NEXT_PUBLIC_DEV_TOKEN_HR_ADMIN,
  HR_OFFICER: process.env.NEXT_PUBLIC_DEV_TOKEN_HR_OFFICER,
  PAYROLL_MANAGER: process.env.NEXT_PUBLIC_DEV_TOKEN_PAYROLL_MANAGER,
  SUPERVISOR: process.env.NEXT_PUBLIC_DEV_TOKEN_SUPERVISOR,
  PLANT_MANAGER: process.env.NEXT_PUBLIC_DEV_TOKEN_PLANT_MANAGER,
  EMPLOYEE: process.env.NEXT_PUBLIC_DEV_TOKEN_EMPLOYEE,
  SYSTEM_ADMIN: process.env.NEXT_PUBLIC_DEV_TOKEN_SYSTEM_ADMIN,
};

export function getTenantId(): string {
  if (typeof window !== "undefined") {
    const stored = window.localStorage.getItem(TENANT_ID_KEY);
    if (stored) return stored;
  }
  return process.env.NEXT_PUBLIC_DEV_TENANT_ID ?? "00000000-0000-0000-0000-000000000001";
}

function readRoleOverrides(): Partial<Record<UserRole, string>> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(DEV_ROLE_TOKEN_OVERRIDES_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/** Paste a freshly-minted token for a specific role (see Header's "Dev Token" input) — takes
 *  priority over the env-var map for that role until cleared, and survives a page reload. */
export function setTokenForRole(role: UserRole, token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LOGGED_OUT_KEY);
  const overrides = readRoleOverrides();
  overrides[role] = token;
  window.localStorage.setItem(DEV_ROLE_TOKEN_OVERRIDES_KEY, JSON.stringify(overrides));
  if (getUserRole() === role) {
    window.localStorage.setItem(DEV_ACCESS_TOKEN_KEY, token);
  }
}

/** Decoded exp claim (seconds since epoch) of whichever token is currently active, or null if it
 *  can't be parsed — used by the Header to show a live "expires in Xm" countdown. No signature
 *  verification here; this is a client-side display convenience only. */
export function getActiveTokenExpiry(): number | null {
  const token = getAccessToken();
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

export function getAccessToken(): string | null {
  const role = getUserRole();
  if (typeof window === "undefined") return ROLE_TOKEN_ENV[role] ?? process.env.NEXT_PUBLIC_DEV_ACCESS_TOKEN ?? null;

  if (window.localStorage.getItem(LOGGED_OUT_KEY) === "1") return null;

  const overrides = readRoleOverrides();
  if (overrides[role]) return overrides[role] as string;

  const stored = window.localStorage.getItem(DEV_ACCESS_TOKEN_KEY);
  if (stored) return stored;

  return ROLE_TOKEN_ENV[role] ?? process.env.NEXT_PUBLIC_DEV_ACCESS_TOKEN ?? null;
}

export function setAccessToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LOGGED_OUT_KEY);
  window.localStorage.setItem(DEV_ACCESS_TOKEN_KEY, token);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setRefreshToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REFRESH_TOKEN_KEY, token);
}

/** Applies a real POST /api/v1/auth/login response: stores both tokens, the resolved tenant, and
 *  the logged-in user's role/display name, then notifies anything watching the role (e.g.
 *  useUserRole) — same listener set setUserRole already notifies, so RBAC-gated UI updates the
 *  instant login completes without a page reload. */
export function applyLoginSession(res: LoginResponse): void {
  if (typeof window === "undefined") return;
  setAccessToken(res.access_token);
  setRefreshToken(res.refresh_token);
  window.localStorage.setItem(TENANT_ID_KEY, res.user.tenant_id);
  window.localStorage.setItem(USER_DISPLAY_KEY, JSON.stringify({ email: res.user.email, fullName: res.user.full_name }));
  window.localStorage.setItem(DEV_ROLE_KEY, res.user.role);
  // Sync the server-side preferred_language into the Zustand persist store so the locale
  // is immediately correct on first paint after login (no separate API call needed).
  // Must happen before any component reads locale from the store.
  if (res.user.preferred_language) {
    const locale = res.user.preferred_language;
    if (locale === "en" || locale === "km" || locale === "zh") {
      try {
        const raw = window.localStorage.getItem("hrms-theme-storage");
        const parsed = raw ? JSON.parse(raw) : { state: {} };
        parsed.state = parsed.state || {};
        parsed.state.locale = locale;
        window.localStorage.setItem("hrms-theme-storage", JSON.stringify(parsed));
        // Also set the cookie for server-side next-intl
        document.cookie = `NEXT_LOCALE=${locale};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`;
        // Update html lang attribute immediately
        document.documentElement.lang = locale;
      } catch {
        // Best-effort — the store will re-hydrate on next render anyway
      }
    }
  }
  // A real login must always win over a previously pasted dev-token: getAccessToken() checks
  // per-role overrides *before* the token set above, so a stale override left from earlier
  // Header "Dev JWT" use (e.g. testing this same role before real accounts existed) would
  // otherwise shadow this fresh access token forever — every API call keeps 401ing on the old
  // dead token while the UI looks logged in, since Login itself never touches that token.
  const overrides = readRoleOverrides();
  if (overrides[res.user.role as UserRole]) {
    delete overrides[res.user.role as UserRole];
    window.localStorage.setItem(DEV_ROLE_TOKEN_OVERRIDES_KEY, JSON.stringify(overrides));
  }
  roleListeners.forEach((listener) => listener(res.user.role as UserRole));
}

let cachedUserRaw: string | null = null;
let cachedUserParsed: { email: string; fullName: string } | null = null;

export function getSessionUserDisplay(): { email: string; fullName: string } | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_DISPLAY_KEY);
  if (raw === cachedUserRaw) {
    return cachedUserParsed;
  }
  cachedUserRaw = raw;
  if (!raw) {
    cachedUserParsed = null;
  } else {
    try {
      cachedUserParsed = JSON.parse(raw);
    } catch {
      cachedUserParsed = null;
    }
  }
  return cachedUserParsed;
}

/** Update the cached display-name portion of the session without a full re-login. Used after a
 *  successful PATCH /users/me display-name change so the Header reflects the new name on the
 *  next getSessionUserDisplay() read (the cache check is by raw-string identity, so writing a new
 *  raw value forces a re-parse). Email is preserved if not provided. */
export function updateSessionUserDisplay(patch: { fullName?: string; email?: string }): void {
  if (typeof window === "undefined") return;
  const current = getSessionUserDisplay();
  const next = {
    email: patch.email ?? current?.email ?? "",
    fullName: patch.fullName ?? current?.fullName ?? "",
  };
  const raw = JSON.stringify(next);
  window.localStorage.setItem(USER_DISPLAY_KEY, raw);
  cachedUserRaw = raw;
  cachedUserParsed = next;
}

export function isAuthenticated(): boolean {
  return getAccessToken() !== null;
}

export function getUserRole(): UserRole {
  if (typeof window === "undefined") return "HR_ADMIN";
  const stored = window.localStorage.getItem(DEV_ROLE_KEY) as UserRole | null;
  if (stored) return stored;
  return "HR_ADMIN";
}

export function setUserRole(role: UserRole): void {
  if (typeof window === "undefined") return;
  // Switching roles via the Header's dev selector is itself an explicit "use the dev session"
  // action, independent of whether a token happens to be found for the new role below.
  window.localStorage.removeItem(LOGGED_OUT_KEY);
  window.localStorage.setItem(DEV_ROLE_KEY, role);
  // Switching the dev role must switch the actual bearer token: the real backend derives role
  // exclusively from the JWT's `role` claim (internal/middleware/auth.go), so leaving the old
  // role's token active after a UI role switch would make the RBAC gate silently lie about which
  // role is actually being exercised server-side.
  const overrides = readRoleOverrides();
  const nextToken = overrides[role] ?? ROLE_TOKEN_ENV[role];
  if (nextToken) {
    window.localStorage.setItem(DEV_ACCESS_TOKEN_KEY, nextToken);
  } else {
    window.localStorage.removeItem(DEV_ACCESS_TOKEN_KEY);
  }
  roleListeners.forEach((listener) => listener(role));
}

export function subscribeUserRole(listener: (role: UserRole) => void): () => void {
  roleListeners.add(listener);
  return () => {
    roleListeners.delete(listener);
  };
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(DEV_ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(TENANT_ID_KEY);
  window.localStorage.removeItem(USER_DISPLAY_KEY);
  window.localStorage.removeItem(DEV_ROLE_KEY);
  window.localStorage.removeItem(DEV_ROLE_TOKEN_OVERRIDES_KEY);
  window.localStorage.setItem(LOGGED_OUT_KEY, "1");
}
