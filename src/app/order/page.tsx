import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getSettings, listLocations, listPackages, listServices } from "@/lib/db";
import { OrderWizardClient } from "@/components/OrderWizardClient";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; package?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();

  return (
    <OrderWizardClient
      settings={getSettings()}
      services={listServices(true)}
      packages={listPackages(true)}
      locations={listLocations(true)}
      initialUser={user}
      initialServiceId={params.service}
      initialPackageId={params.package}
    />
  );
}
