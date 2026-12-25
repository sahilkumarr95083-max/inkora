import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/db";
import { AccountClient } from "@/components/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const [settings, user] = await Promise.all([getSettings(), getCurrentUser()]);
  return <AccountClient settings={settings} initialUser={user} />;
}
