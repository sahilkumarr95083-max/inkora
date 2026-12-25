import React from "react";
import {
  getSettings,
  listApprovedReviews,
  listLocations,
  listPackages,
  listServices,
} from "@/lib/db";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, services, packages, locations, reviews] = await Promise.all([
    getSettings(),
    listServices(true),
    listPackages(true),
    listLocations(true),
    listApprovedReviews(),
  ]);

  return (
    <HomeClient
      data={{
        settings,
        services,
        packages,
        locations,
        reviews,
      }}
    />
  );
}
