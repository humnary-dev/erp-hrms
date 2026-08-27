"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Shield, User, HelpCircle, FileText, KeyRound, LogOut } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import ThemeSelector from "./ThemeSelector";
import GlobalSearch from "./GlobalSearch";
import { clearSession, getActiveTokenExpiry, getRefreshToken, getSessionUserDisplay, setTokenForRole, setUserRole } from "@/lib/api/session";
import { logout as logoutRequest } from "@/lib/api/auth";
import { useUserRole } from "@/hooks/useUserRole";
import { ALL_ROLES, UserRole, hasPermission } from "@/lib/rbac";
import { formatLabel } from "@/lib/formatters";
import NotificationCenterDropdown from "./NotificationCenterDropdown";
import NotificationRulesModal from "../workforce/settings/NotificationRulesModal";

/** Live "expires in Xm Ys" countdown for the current role's bearer token, decoded client-side from
 *  the JWT's exp claim — see session.ts's doc comment on the 15-minute dev-token TTL. */
function useTokenCountdown(role: UserRole) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const exp = getActiveTokenExpiry();
      setRemaining(exp ? exp - Math.floor(Date.now() / 1000) : null);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);
  return remaining;
}

export default function Header() {
  const router = useRouter();
  const t = useTranslations("header");
  const tCommon = useTranslations("common");
  const { setAuditLogOpen } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();
  const currentRole = useUserRole();
  const tokenRemaining = useTokenCountdown(currentRole);
  const [isTokenBoxOpen, setIsTokenBoxOpen] = useState(false);
  const [pastedToken, setPastedToken] = useState("");
  const [isNotificationRulesModalOpen, setIsNotificationRulesModalOpen] = useState(false);
  const sessionUser = React.useSyncExternalStore(
    () => () => {},
    getSessionUserDisplay,
    () => null
  );

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setUserRole(e.target.value as UserRole);
  };

  const handleTokenPaste = () => {
    if (!pastedToken.trim()) return;
    setTokenForRole(currentRole, pastedToken.trim());
    setPastedToken("");
    setIsTokenBoxOpen(false);
  };

  const handleLogout = async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      // Best-effort — revokes the refresh token server-side (internal/logic/auth.Logout), but
      // logout must proceed client-side even if this network call fails.
      await logoutRequest(refreshToken).catch(() => {});
    }
    clearSession();
    router.push("/login");
  };

  const canViewGlobalAudit = hasPermission(currentRole, "audit_log:global");

  return (
    // `sticky top-0` was a no-op here — this header sits outside <main> in a flex column whose
    // parent has overflow-hidden (src/app/(dashboard)/layout.tsx), so it's always visible
    // regardless of positioning. Combined with backdrop-blur-md, the pointless `sticky` risked
    // triggering unnecessary GPU repaint/compositing on every scroll frame of <main> underneath —
    // a real hardware-dependent jank source that headless/DOM-level testing can't detect, but
    // exactly the class of bug "content jumps/flickers while scrolling" describes. z-30 stays: the
    // role selector and Dev JWT popovers still need to layer above the sidebar/content below.
    <header className="h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between z-30 transition-colors">
      {/* Global Search Bar */}
      <div className="flex-1 max-w-md min-w-0">
        <GlobalSearch />
      </div>

      {/* Right User & Role Toolbar */}
      <div className="flex items-center gap-3">
        {/* Theme Selector */}
        <ThemeSelector />

        {/* Interactive Dev Role Selector + Dev JWT paste-override — instant role-swapping and
            manual token minting for QA against roles with no real seeded login yet (see
            session.ts's doc comment). Gated out of production builds: neither has any business
            being reachable by a real end user, and `NODE_ENV` is statically inlined by Next.js so
            this whole block (including the imports/hooks it alone needs) is dead-code-eliminated
            from the production bundle, not just hidden at runtime. */}
        {process.env.NODE_ENV !== "production" && (
          <>
            <div className={`flex items-center gap-1.5 ${themeConfig.bgSoft} border ${themeConfig.borderAccent} px-2 py-0.5 rounded-md ${themeConfig.textAccent} text-xs font-mono`}>
              <Shield className="w-3.5 h-3.5" />
              <select
                value={currentRole}
                onChange={handleRoleChange}
                className="bg-transparent font-semibold cursor-pointer focus:outline-none text-xs"
                title={t("switchRbacDevRole")}
              >
                {ALL_ROLES.map((r) => (
                  <option key={r.value} value={r.value} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    {r.label} ({formatLabel(r.value)})
                  </option>
                ))}
              </select>
            </div>

            {/* Dev JWT status + paste-override — real backend rejects the placeholder token that used
                to live here; see session.ts's doc comment for `hack/dev-token` usage. */}
            <div className="relative">
              <button
                onClick={() => setIsTokenBoxOpen((v) => !v)}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-xs font-mono transition-colors ${
                  tokenRemaining === null
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-400"
                    : tokenRemaining <= 60
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                    : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
                title={t("devJwtStatus")}
              >
                <KeyRound className="w-3.5 h-3.5" />
                {tokenRemaining === null ? t("noToken") : tokenRemaining > 0 ? `${Math.floor(tokenRemaining / 60)}m ${tokenRemaining % 60}s` : t("expired")}
              </button>
              {isTokenBoxOpen && (
                <div className="absolute right-0 mt-1 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl p-3 z-30 text-xs space-y-2">
                  <p className="text-slate-500 dark:text-slate-400">
                    {t("mintTokenInstruction", { role: currentRole })}
                  </p>
                  <code className="block bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded p-1.5 font-mono text-[10px] break-all">
                    JWT_SECRET=dev_insecure_secret_change_me go run ./hack/dev-token -role {currentRole}
                  </code>
                  <textarea
                    value={pastedToken}
                    onChange={(e) => setPastedToken(e.target.value)}
                    placeholder={t("pasteTokenPlaceholder")}
                    rows={3}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded p-1.5 font-mono text-[10px] text-slate-800 dark:text-slate-200"
                  />
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setIsTokenBoxOpen(false)} className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {tCommon("cancel")}
                    </button>
                    <button onClick={handleTokenPaste} className="px-2 py-1 rounded bg-blue-600 text-white font-semibold">
                      {t("useToken")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Global Audit Log Button (SYSTEM_ADMIN only) */}
        {canViewGlobalAudit && (
          <button
            onClick={() => setAuditLogOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-md hover:bg-amber-500/20 transition-colors"
            title={t("globalSystemAuditTrail")}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{t("globalAudit")}</span>
          </button>
        )}

        {/* In-App Notification Center */}
        <NotificationCenterDropdown onOpenRulesModal={() => setIsNotificationRulesModalOpen(true)} />

        <button className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors">
          <HelpCircle className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

        {/* User Profile — avatar + name open the Preferences page; Log Out is a separate action */}
        <div className="flex items-center gap-2.5 pl-1">
          <button
            onClick={() => router.push("/preferences")}
            className="flex items-center gap-2.5 rounded-md p-1 -m-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={t("preferences")}
          >
            <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 font-semibold text-xs">
              <User className="w-4 h-4" />
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-none">
                {sessionUser?.fullName ?? t("devSession")}
              </p>
              <p className="text-[10px] text-slate-500 leading-tight">{t("role")} {currentRole}</p>
            </div>
          </button>
          <button
            onClick={handleLogout}
            className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 hover:text-rose-400 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors"
            title={t("logOut")}
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Notification Routing Rules Modal (HR_ADMIN / SYSTEM_ADMIN) */}
      <NotificationRulesModal
        isOpen={isNotificationRulesModalOpen}
        onClose={() => setIsNotificationRulesModalOpen(false)}
      />
    </header>
  );
}
