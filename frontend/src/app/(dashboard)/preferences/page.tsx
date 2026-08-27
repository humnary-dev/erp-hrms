import PreferencesView from "@/components/preferences/PreferencesView";

// Every request carries tenant/auth context (X-Tenant-ID, bearer token — see
// src/lib/api/session.ts) that scopes this data; it must never be statically cached and served
// across tenants. The profile + preferences are fetched client-side via react-query after auth.
export const dynamic = "force-dynamic";

export default function PreferencesPage() {
  return <PreferencesView />;
}