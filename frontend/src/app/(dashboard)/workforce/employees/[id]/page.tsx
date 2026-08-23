"use client";

import React from "react";
import { useParams } from "next/navigation";
import EmployeeDetailPage from "@/components/workforce/EmployeeDetailPage";

export default function EmployeeDetailRoute() {
  const params = useParams<{ id: string }>();
  return <EmployeeDetailPage employeeId={params.id} />;
}
