import React from "react";
import { getSettings } from "@/lib/db";
import { TrackOrderClient } from "@/components/TrackOrderClient";

export const dynamic = "force-dynamic";

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; mobile?: string }>;
}) {
  const [params, settings] = await Promise.all([searchParams, getSettings()]);
  return (
    <TrackOrderClient
      settings={settings}
      initialCode={params.code ?? ""}
      initialMobile={params.mobile ?? ""}
    />
  );
}
