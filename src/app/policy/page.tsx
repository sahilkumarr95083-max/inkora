import React from "react";
import { getSettings } from "@/lib/db";
import { PolicyClient } from "@/components/PolicyClient";

export const dynamic = "force-dynamic";

export default async function PolicyPage() {
  const settings = await getSettings();
  return <PolicyClient settings={settings} />;
}
