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

export default function HomePage() {
  const data = {
    settings: getSettings(),
    services: listServices(true),
    packages: listPackages(true),
    locations: listLocations(true),
    reviews: listApprovedReviews(),
  };

  return <HomeClient data={data} />;
}
