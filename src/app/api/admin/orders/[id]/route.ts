import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getOrderDetailById, logNotification, updateOrderByAdmin } from "@/lib/db";
import { adminOrderUpdateSchema } from "@/lib/validation";
import { buildWhatsAppLink, getAdminStatusMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const order = await getOrderDetailById(id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const whatsappMessage = getAdminStatusMessage({
      orderCode: order.orderCode,
      customerName: order.customerName,
      status: order.status,
      balanceDue: order.balanceDue,
      pickupLocation: order.pickupLocationNameEn ?? undefined,
      note: order.deliveryNote || undefined,
    });
    const whatsappUrl = buildWhatsAppLink(order.mobile, whatsappMessage);

    return NextResponse.json({ order, whatsappUrl, whatsappMessage });
  } catch (err) {
    console.error("GET /api/admin/orders/[id] error:", err);
    return NextResponse.json({ error: "Failed to load order" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminOrderUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const updated = await updateOrderByAdmin(id, auth.user.id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const whatsappMessage = getAdminStatusMessage({
      orderCode: updated.orderCode,
      customerName: updated.customerName,
      status: updated.status,
      balanceDue: updated.balanceDue,
      pickupLocation: updated.pickupLocationNameEn ?? undefined,
      note: parsed.data.statusNote || updated.deliveryNote || undefined,
    });
    const whatsappUrl = buildWhatsAppLink(updated.mobile, whatsappMessage);

    if (parsed.data.status) {
      await logNotification({
        orderId: updated.id,
        channel: "whatsapp_click_to_chat",
        eventType: `status_${parsed.data.status}`,
        recipient: updated.mobile,
        message: whatsappMessage,
        status: "prepared",
      });
    }

    return NextResponse.json({ order: updated, whatsappUrl, whatsappMessage });
  } catch (err) {
    console.error("PATCH /api/admin/orders/[id] error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
