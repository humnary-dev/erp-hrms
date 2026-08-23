import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/queryClient";
import { fetchEmployees } from "@/lib/api/employees";
import { workforceKeys } from "@/lib/api/queryKeys";
import WorkforceView from "@/components/workforce/WorkforceView";

const DEFAULT_LIST_QUERY = { page: 1, page_size: 50 };

// Every request carries tenant/auth context (X-Tenant-ID, bearer token — see src/lib/api/session.ts)
// that scopes this data; it must never be statically cached and served across tenants.
export const dynamic = "force-dynamic";

export default async function WorkforcePage() {
  const queryClient = getQueryClient();

  // MSW's Node interception (src/instrumentation.ts) doesn't reliably reach Next 16
  // Turbopack's server-render worker in dev — a known interop gap, not this app's fetch
  // wiring. Skip the server prefetch while mocked; the client picks it up post-hydration
  // via the browser MSW worker instead. Once NEXT_PUBLIC_API_MOCKING=disabled points at a
  // real backend, this prefetches normally (plain network fetch, no interception involved).
  if (process.env.NEXT_PUBLIC_API_MOCKING === "disabled") {
    await queryClient.prefetchQuery({
      queryKey: workforceKeys.employeeList(DEFAULT_LIST_QUERY),
      queryFn: () => fetchEmployees(DEFAULT_LIST_QUERY),
    });
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <WorkforceView />
    </HydrationBoundary>
  );
}
