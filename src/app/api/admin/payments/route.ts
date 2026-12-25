import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  adminRecordCashPayment,
  adminVerifyOrRejectPayment,
  getOrderDetailById,
  listAllPayments,
} from "@/lib/db";
import { adminPaymentActionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const status = req.nextUrl.searchParams.get("status") ?? "all";
    const payments = await listAllPayments(status);
    return NextResponse.json({ payments });
  } catch (err) {
    console.error("GET /api/admin/payments error:", err);
    return NextResponse.json({ error: "Failed to load payments" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const body = await req.json();
    const parsed = adminPaymentActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment action" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.action === "verify" || data.action === "reject") {
      if (!data.paymentId) {
        return NextResponse.json({ error: "paymentId is required" }, { status: 400 });
      }
      const updated = await adminVerifyOrRejectPayment(
        data.paymentId,
        auth.user.id,
        data.action === "verify" ? "verified" : "rejected",
        data.note
      );
      if (!updated) {
        return NextResponse.json({ error: "Payment record not found" }, { status: 404 });
      }
      return NextResponse.json({ payment: updated });
    }

    // Record cash payment
    if (!data.orderId || !data.amount) {
      return NextResponse.json(
        { error: "orderId and positive amount are required to record cash payment" },
        { status: 400 }
      );
    }

    const order = await getOrderDetailById(data.orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const payment = await adminRecordCashPayment({
      orderId: data.orderId,
      adminId: auth.user.id,
      kind: data.kind ?? "advance",
      amount: data.amount,
      note: data.note,
    });
    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/payments error:", err);
    return NextResponse.json({ error: "Payment action failed" }, { status: 500 });
  }
}
