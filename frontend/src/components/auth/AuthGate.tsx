"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useIsAuthenticated } from "@/hooks/useIsAuthenticated";

/**
 * Redirects to /login when there's truly no session at all (no real login, no dev-role-switcher
 * token, no env-var-configured dev token).
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const authed = useIsAuthenticated();

  useEffect(() => {
    if (!authed) router.replace("/login");
  }, [authed, router]);

  if (!authed) return null;
  return <>{children}</>;
}
