import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    return NextResponse.json({ customers: await listCustomers() });
  } catch (err) {
    console.error("GET /api/admin/customers error:", err);
    return NextResponse.json({ error: "Failed to load customers" }, { status: 500 });
  }
}
