"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Building2, Lock, Mail, LogIn, ArrowLeft, ArrowRight } from "lucide-react";
import { login, resolveOrgs } from "@/lib/api/auth";
import { applyLoginSession } from "@/lib/api/session";
import { ApiError } from "@/lib/api/client";
import { useIsAuthenticated } from "@/hooks/useIsAuthenticated";
import { OrgSummary } from "@/lib/api/types";

/**
 * Real credential login against POST /api/v1/auth/login (internal/logic/auth.Login) — no mock
 * fallback. Seed data (manifest/sql/seed/dev_seed.sql) only has passwords for two of the seven
 * roles today (HR_ADMIN/SYSTEM_ADMIN); the Header's dev-role switcher + hack/dev-token remain the
 * path for the other five until they get real seeded accounts too.
 *
 * Email-first flow: the user only ever types email + password. Submitting the email calls
 * POST /api/v1/auth/orgs (internal/logic/auth.ResolveOrgs) to find which org(s) it belongs to —
 * zero or one match skips straight to the password step (tenant_slug auto-filled or left for
 * TenantResolve's subdomain fallback), more than one shows a picker first. This only matters on a
 * bare origin like local dev; a real subdomain deployment (acme.hrms.example.com) never reaches
 * this at all since TenantResolve already knows the tenant from the Host header.
 */
type Step = "email" | "select-org" | "password";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgs, setOrgs] = useState<OrgSummary[]>([]);
  const [tenantSlug, setTenantSlug] = useState("");
  const [error, setError] = useState("");
  const hasDevSession = useIsAuthenticated();

  const resolveOrgsMutation = useMutation({
    mutationFn: () => resolveOrgs({ email }),
    onSuccess: (res) => {
      setOrgs(res.orgs);
      if (res.orgs.length === 1) {
        setTenantSlug(res.orgs[0].slug);
        setStep("password");
      } else if (res.orgs.length > 1) {
        setStep("select-org");
      } else {
        // No known org for this email — proceed anyway (TenantResolve's subdomain fallback may
        // still resolve one, or Login will fail with its generic invalid-credentials message).
        // Never surfacing "we don't recognize that email" here keeps this indistinguishable from
        // a wrong password, same as Login's own error already does.
        setTenantSlug("");
        setStep("password");
      }
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : "Something went wrong — try again.");
    },
  });

  const loginMutation = useMutation({
    mutationFn: () => login({ tenant_slug: tenantSlug, email, password }),
    onSuccess: (res) => {
      applyLoginSession(res);
      router.push("/workforce");
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : "Login failed.");
    },
  });

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    resolveOrgsMutation.mutate();
  };

  const handleOrgSelect = (slug: string) => {
    setTenantSlug(slug);
    setStep("password");
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    loginMutation.mutate();
  };

  const startOver = () => {
    setError("");
    setPassword("");
    setOrgs([]);
    setTenantSlug("");
    setStep("email");
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400 mx-auto mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-100">Factory HRMS</h1>
          <p className="text-xs text-slate-400 mt-1">Sign in to the Workforce Registry</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-2xl">
          {step === "email" && (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    required
                    autoFocus
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.test"
                    className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 pl-8 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={resolveOrgsMutation.isPending}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-md text-xs font-semibold transition-colors"
              >
                {resolveOrgsMutation.isPending ? "Checking…" : "Next"}
                {!resolveOrgsMutation.isPending && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}

          {step === "select-org" && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-300 mb-1">Choose your organization</p>
                <p className="text-[11px] text-slate-500">{email} has access to more than one.</p>
              </div>

              <div className="space-y-1.5">
                {orgs.map((org) => (
                  <button
                    key={org.slug}
                    type="button"
                    onClick={() => handleOrgSelect(org.slug)}
                    className="w-full flex items-center gap-2 px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-left text-xs text-slate-100 hover:border-blue-500 hover:bg-slate-900 transition-colors"
                  >
                    <Building2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>{org.name}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startOver}
                className="w-full flex items-center justify-center gap-1 text-[11px] text-slate-500 hover:text-slate-300 transition-colors"
              >
                <ArrowLeft className="w-3 h-3" /> Use a different email
              </button>
            </div>
          )}

          {step === "password" && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <button
                  type="button"
                  onClick={startOver}
                  className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-300 transition-colors mb-2"
                >
                  <ArrowLeft className="w-3 h-3" /> {email}
                </button>
                {orgs.length === 1 && <p className="text-[11px] text-slate-500 mb-2">Signing in to {orgs[0].name}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    required
                    autoFocus
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-950 border border-slate-700 rounded-md p-2 pl-8 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={loginMutation.isPending}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-md text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                {loginMutation.isPending ? "Signing in..." : "Sign In"}
              </button>
            </form>
          )}

          {hasDevSession && (
            <button
              type="button"
              onClick={() => router.push("/workforce")}
              className="w-full text-center text-[11px] text-slate-500 hover:text-slate-300 transition-colors"
            >
              Continue with current dev session instead
            </button>
          )}
        </div>

        <p className="text-[10px] text-slate-600 text-center mt-4">
          No account with a password yet? Use the Header&apos;s Dev Role switcher after continuing with a dev session.
        </p>
      </div>
    </div>
  );
}
