"use client";

import React, { createContext, useContext, useCallback, useEffect, useRef, useState } from "react";
import { NextIntlClientProvider } from "next-intl";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";

import enMessages from "@/i18n/messages/en.json";
import kmMessages from "@/i18n/messages/km.json";
import zhMessages from "@/i18n/messages/zh.json";

const MESSAGE_MAP: Record<Locale, typeof enMessages> = {
  en: enMessages,
  km: kmMessages,
  zh: zhMessages,
};

interface LocaleContextValue {
  /** Currently active locale */
  locale: Locale;
  /** Switch locale locally and persist to server */
  setLocale: (locale: Locale) => void;
  /** Whether to show English gloss tags alongside translated labels */
  showEnglishTag: boolean;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  setLocale: () => {},
  showEnglishTag: false,
});

export function useLocale() {
  return useContext(LocaleContext);
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const storeLocale = useWorkforceStore((s) => s.locale);
  const setLocaleStore = useWorkforceStore((s) => s.setLocale);

  // The server always renders DEFAULT_LOCALE (it has no access to localStorage), while the
  // store's `locale` is read synchronously from localStorage on the client and can already differ
  // on first render for a returning user (see useThemeConfig.ts, which documents the identical
  // issue for theme/mode). NextIntlClientProvider's `messages` prop feeds every t() call in the
  // tree, so a mismatch here isn't a single attribute — it's every translated string, which is
  // what makes it surface as a full-page hydration failure. Gate on `mounted` so the first client
  // render matches the server, then flip to the real persisted locale right after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const locale: Locale = mounted ? storeLocale : DEFAULT_LOCALE;
  const prevLocaleRef = useRef<Locale>(locale);

  // Set the NEXT_LOCALE cookie so the server-side getRequestConfig reads the right locale.
  // This must happen on every render where locale changes so the cookie stays in sync.
  useEffect(() => {
    if (locale !== prevLocaleRef.current) {
      prevLocaleRef.current = locale;
      document.documentElement.lang = locale;
    }
    // Always keep the cookie in sync — first render, subsequent changes, and any external changes.
    document.cookie = `NEXT_LOCALE=${locale};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`;
  }, [locale]);

  // Set lang attribute on first mount too
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback(
    (newLocale: Locale) => {
      setLocaleStore(newLocale);
    },
    [setLocaleStore],
  );

  const showEnglishTag = locale !== "en";

  return (
    <LocaleContext.Provider value={{ locale, setLocale, showEnglishTag }}>
      <NextIntlClientProvider locale={locale} messages={MESSAGE_MAP[locale]}>
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}