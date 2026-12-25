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
  const [user, settings, services, packages, locations] = await Promise.all([
    getCurrentUser(),
    getSettings(),
    listServices(true),
    listPackages(true),
    listLocations(true),
  ]);

  return (
    <OrderWizardClient
      settings={settings}
      services={services}
      packages={packages}
      locations={locations}
      initialUser={user}
      initialServiceId={params.service}
      initialPackageId={params.package}
    />
  );
}
