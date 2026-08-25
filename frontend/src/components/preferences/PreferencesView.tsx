"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Loader2, User, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocale } from "@/i18n/provider";
import type { Locale } from "@/i18n/config";
import {
  useMeQuery,
  useUpdateMeMutation,
  useUserAvatarUrlQuery,
  useUploadUserAvatarMutation,
} from "@/hooks/usePreferences";
import { updateSessionUserDisplay } from "@/lib/api/session";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // mirrors the backend's maxAvatarUploadBytes
const ROWS_PER_PAGE_OPTIONS = [10, 25, 50, 100, 200];

const LANGUAGE_OPTIONS: { value: Locale; label: string; flag: string }[] = [
  { value: "en", label: "English", flag: "🇬🇧" },
  { value: "km", label: "ភាសាខ្មែរ", flag: "🇰🇭" },
  { value: "zh", label: "中文", flag: "🇨🇳" },
];

/** Preferences page — the single home for the authenticated user's account profile + display
 *  settings (avatar, display name, language, rows-per-page). All four fields are read via
 *  useMeQuery (GET /users/me) and written via useUpdateMeMutation (PATCH /users/me), except the
 *  avatar which uses its own upload/presign endpoints. Language additionally calls setLocale so
 *  next-intl re-renders the page in the new locale immediately. */
export default function PreferencesView() {
  const t = useTranslations("preferences");
  const { setLocale } = useLocale();

  const meQuery = useMeQuery();
  const updateMeMutation = useUpdateMeMutation();
  const avatarUrlQuery = useUserAvatarUrlQuery(meQuery.data?.has_avatar ?? false);
  const uploadAvatarMutation = useUploadUserAvatarMutation();

  const profile = meQuery.data;

  // --- Display name local state (so the user can type before saving) ---
  const [displayName, setDisplayName] = useState("");
  const [nameSavedFlash, setNameSavedFlash] = useState(false);
  useEffect(() => {
    if (profile) setDisplayName(profile.full_name);
  }, [profile?.full_name]); // eslint-disable-line react-hooks/exhaustive-deps -- reset when the server value changes

  const [avatarError, setAvatarError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (meQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        <span className="text-sm">{t("loading")}</span>
      </div>
    );
  }
  if (meQuery.isError || !profile) {
    return (
      <div className="py-20 text-center text-sm text-rose-500">{t("loadFailed")}</div>
    );
  }

  const handleSaveName = () => {
    const trimmed = displayName.trim();
    if (!trimmed || trimmed === profile.full_name) return;
    updateMeMutation.mutate(
      { full_name: trimmed },
      {
        onSuccess: () => {
          updateSessionUserDisplay({ fullName: trimmed });
          setNameSavedFlash(true);
          setTimeout(() => setNameSavedFlash(false), 1500);
        },
      }
    );
  };

  const handleLanguageChange = (newLocale: Locale) => {
    setLocale(newLocale); // updates Zustand + cookie → NextIntlClientProvider re-renders immediately
    updateMeMutation.mutate({ preferred_language: newLocale }); // persist server-side
  };

  const handleRowsPerPageChange = (value: number) => {
    updateMeMutation.mutate({ rows_per_page: value });
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarError("");
    if (!file.type.startsWith("image/")) {
      setAvatarError(t("avatar.invalidFile"));
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError(t("avatar.invalidFile"));
      return;
    }
    uploadAvatarMutation.mutate(file, {
      onError: (err) => setAvatarError(err.message || t("avatar.uploadFailed")),
    });
  };

  const avatarBusy = uploadAvatarMutation.isPending || (profile.has_avatar && avatarUrlQuery.isLoading);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">{t("title")}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t("subtitle")}</p>
      </div>

      {/* --- Avatar --- */}
      <Section title={t("avatar.title")} description={t("avatar.description")}>
        <div className="flex items-center gap-4">
          <div
            className="relative w-20 h-20 rounded-full bg-slate-200 dark:bg-slate-800 border-2 border-blue-500/40 overflow-hidden flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 shadow-xs group cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            title={t("avatar.title")}
          >
            {avatarUrlQuery.data?.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- presigned S3 URL, not an app asset next/image can optimize
              <img src={avatarUrlQuery.data.url} alt="Avatar" className="w-full h-full object-cover" />
            ) : avatarBusy ? (
              <Loader2 className="w-1/3 h-1/3 animate-spin text-slate-400" />
            ) : profile.full_name ? (
              <span className="text-2xl">{profile.full_name[0]?.toUpperCase()}</span>
            ) : (
              <User className="w-1/2 h-1/2" />
            )}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-0.5 text-white">
              <Camera className="w-5 h-5" />
              <span className="text-[9px] font-medium leading-none">{t("avatar.title")}</span>
            </div>
          </div>
          {avatarBusy && (
            <span className="text-xs text-slate-400">{t("avatar.uploading")}</span>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
        </div>
        {avatarError && <p className="text-xs text-rose-500 mt-2">{avatarError}</p>}
      </Section>

      {/* --- Display name --- */}
      <Section title={t("displayName.title")} description={t("displayName.description")}>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t("displayName.placeholder")}
            maxLength={120}
            className="flex-1 px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <button
            onClick={handleSaveName}
            disabled={
              updateMeMutation.isPending ||
              !displayName.trim() ||
              displayName.trim() === profile.full_name
            }
            className="px-4 py-2 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
          >
            {nameSavedFlash ? (
              <>
                <Check className="w-3.5 h-3.5" />
                {t("displayName.saved")}
              </>
            ) : updateMeMutation.isPending ? (
              t("displayName.saving")
            ) : (
              t("displayName.save")
            )}
          </button>
        </div>
      </Section>

      {/* --- Language --- */}
      <Section title={t("language.title")} description={t("language.description")}>
        <select
          value={profile.preferred_language}
          onChange={(e) => handleLanguageChange(e.target.value as Locale)}
          className="w-full max-w-xs px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.flag} {opt.label}
            </option>
          ))}
        </select>
      </Section>

      {/* --- Rows per page --- */}
      <Section title={t("rowsPerPage.title")} description={t("rowsPerPage.description")}>
        <select
          value={profile.rows_per_page}
          onChange={(e) => handleRowsPerPageChange(Number(e.target.value))}
          className="w-full max-w-xs px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          {ROWS_PER_PAGE_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </Section>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 p-5 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
      </div>
      {children}
    </div>
  );
}