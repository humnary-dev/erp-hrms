import React from "react";
import PlantDetailPage from "@/components/core-shared/PlantDetailPage";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function PlantRegistrationPage({ params }: PageProps) {
  const resolvedParams = await params;
  return <PlantDetailPage plantId={resolvedParams.id} />;
}
