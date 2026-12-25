import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAdminOverviewStats, listNotifications } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const [stats, notifications] = await Promise.all([
      getAdminOverviewStats(),
      listNotifications(25),
    ]);
    return NextResponse.json({ stats, notifications });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json({ error: "Failed to load admin overview" }, { status: 500 });
  }
}
