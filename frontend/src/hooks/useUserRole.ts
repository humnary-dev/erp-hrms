"use client";

import { useSyncExternalStore } from "react";
import { UserRole } from "@/lib/rbac";
import { getUserRole, subscribeUserRole } from "@/lib/api/session";

function getSnapshot(): UserRole {
  return getUserRole();
}

function getServerSnapshot(): UserRole {
  return "HR_ADMIN";
}

export function useUserRole(): UserRole {
  return useSyncExternalStore(subscribeUserRole, getSnapshot, getServerSnapshot);
}
