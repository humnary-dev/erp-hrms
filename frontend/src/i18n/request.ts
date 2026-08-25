import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { LOCALES, DEFAULT_LOCALE, type Locale } from "./config";

export { LOCALES, DEFAULT_LOCALE, type Locale };

export default getRequestConfig(async () => {
  // In a request context, read the locale from the cookie set by the client.
  // Falls back to DEFAULT_LOCALE when no cookie is present (first visit, SSR).
  const store = await cookies();
  const localeCookie = store.get("NEXT_LOCALE")?.value;

  // Validate the cookie value against our known locales
  const locale: Locale = LOCALES.includes(localeCookie as Locale)
    ? (localeCookie as Locale)
    : DEFAULT_LOCALE;

  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});