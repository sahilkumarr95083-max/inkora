import React from "react";
import { getSettings } from "@/lib/db";
import { PolicyClient } from "@/components/PolicyClient";

export const dynamic = "force-dynamic";

export default function PolicyPage() {
  return <PolicyClient settings={getSettings()} />;
}
