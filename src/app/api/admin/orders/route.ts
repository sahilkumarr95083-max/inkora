import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listAllOrders } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ("response" in auth) return auth.response;

  const status = req.nextUrl.searchParams.get("status") ?? "all";
  const search = req.nextUrl.searchParams.get("search") ?? "";
  const orders = listAllOrders({ status, search });
  return NextResponse.json({ orders });
}
