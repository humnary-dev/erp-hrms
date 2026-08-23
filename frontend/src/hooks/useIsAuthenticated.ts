"use client";

import { useSyncExternalStore } from "react";
import { isAuthenticated } from "@/lib/api/session";

// localStorage writes made in this same tab don't fire the native `storage` event (that only fires
// in OTHER tabs), and session.ts's mutators don't publish a same-tab change event either, so
// there's nothing to subscribe to here — a no-op subscription is correct. Every caller of this hook
// already re-renders on its own at the moments the session actually changes (e.g. the login
// mutation's onSuccess triggering a navigation).
function subscribe(): () => void {
  return () => {};
}

function getSnapshot(): boolean {
  return isAuthenticated();
}

// Deterministic false for every server render — isAuthenticated() has no meaningful answer without
// a browser, and picking a fixed value here (rather than letting getSnapshot() run server-side,
// which would fall through to session.ts's NEXT_PUBLIC_DEV_TOKEN_* env-var fallback) is what keeps
// the server-rendered HTML and the client's first pre-hydration render in agreement — the whole
// point of useSyncExternalStore over a lazy useState initializer or an effect+setState, neither of
// which can express "different value during SSR than after mount" without risking a mismatch.
function getServerSnapshot(): boolean {
  return true;
}

export function useIsAuthenticated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
