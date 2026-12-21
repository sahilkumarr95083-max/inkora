import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAdminOverviewStats, listNotifications } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const stats = getAdminOverviewStats();
  const notifications = listNotifications(25);
  return NextResponse.json({ stats, notifications });
}
