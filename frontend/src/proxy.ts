import { NextRequest } from "next/server";

/**
 * Replaces next.config.ts's old rewrites()-based proxy for /api/v1/workforce/* and
 * /api/v1/auth/* — that mechanism was hanging indefinitely (confirmed via curl: TCP connects,
 * request is fully sent, zero bytes ever come back, for every method including a bare GET with
 * no body) on this Next 16.3.0 + Node 24 combination, in both Turbopack and webpack dev modes.
 * Root cause matches a known Node fetch/undici gotcha: a request whose body is a ReadableStream
 * (Next's internal rewrite-to-external-URL path attaches the incoming request body unconditionally)
 * requires `duplex: "half"` on the outgoing fetch() or it can hang rather than throw. Next's own
 * built-in rewrite proxy isn't setting that internally here, so it hangs on every call.
 *
 * Doing the forward manually here sidesteps that entirely — GET/HEAD never get a body attached,
 * and every other method sets `duplex: "half"` explicitly. Same purpose as the old rewrites: the
 * browser only ever talks to its own origin (no CORS involved, since the real backend has no CORS
 * middleware), and this proxy forwards server-to-server to the real backend.
 */

const BACKEND_ORIGIN = process.env.BACKEND_API_ORIGIN || "http://localhost:8000";

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "host",
  "content-length",
  "transfer-encoding",
  "keep-alive",
  "upgrade",
]);

export default async function proxy(request: NextRequest) {
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, BACKEND_ORIGIN);

  const forwardedHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      forwardedHeaders.set(key, value);
    }
  });

  const hasBody = !["GET", "HEAD"].includes(request.method);

  const backendResponse = await fetch(target, {
    method: request.method,
    headers: forwardedHeaders,
    body: hasBody ? request.body : undefined,
    // Required by Node's fetch whenever `body` is a ReadableStream — see the file doc comment
    // above for why omitting this is exactly what made the old rewrites()-based proxy hang.
    duplex: hasBody ? "half" : undefined,
    redirect: "manual",
  } as RequestInit);

  const responseHeaders = new Headers();
  backendResponse.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });

  return new Response(backendResponse.body, {
    status: backendResponse.status,
    statusText: backendResponse.statusText,
    headers: responseHeaders,
  });
}

export const config = {
  matcher: ["/api/v1/workforce/:path*", "/api/v1/auth/:path*", "/healthz"],
};
