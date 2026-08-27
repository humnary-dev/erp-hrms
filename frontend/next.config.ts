import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * The real backend (backend/internal/cmd/cmd.go) has no CORS middleware anywhere in its
 * middleware chain — confirmed by grepping internal/ for Cors/CORS/Access-Control, nothing
 * exists. A browser-side fetch from the frontend's origin straight to the backend's origin
 * (different ports in every real deployment: frontend :3000, backend :8000) is therefore
 * blocked by the browser's CORS preflight check.
 *
 * Same-origin proxying for `/api/v1/workforce/*` and `/api/v1/auth/*` used to live here via
 * `rewrites()` targeting an external URL, but that hung indefinitely on every single call under
 * this Next 16.3.0 + Node 24 combination (both Turbopack and webpack dev servers) — see
 * `src/proxy.ts`'s doc comment for the root cause and the replacement implementation.
 */
const nextConfig: NextConfig = {};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);