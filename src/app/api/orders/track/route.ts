import { NextRequest, NextResponse } from "next/server";
import { getOrderDetailByCodeAndMobile, getSettings } from "@/lib/db";
import { addTrackingGrantCookie } from "@/lib/security";
import { buildUpiLink, generateUpiQrDataUrl } from "@/lib/upi";
import { normalizeMobile, trackOrderSchema } from "@/lib/validation";
import { buildWhatsAppLink, getCustomerEnquiryMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = trackOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid Order ID or mobile number" },
        { status: 400 }
      );
    }

    const orderCode = parsed.data.orderCode.toUpperCase();
    const mobile = normalizeMobile(parsed.data.mobile);
    const order = await getOrderDetailByCodeAndMobile(orderCode, mobile);

    if (!order) {
      return NextResponse.json(
        { error: "No order found matching that Order ID and mobile number." },
        { status: 404 }
      );
    }

    await addTrackingGrantCookie(order.orderCode, mobile);

    const settings = await getSettings();
    const dueNow = Math.max(0, order.balanceDue);
    const upiLink =
      dueNow > 0
        ? buildUpiLink({
            upiId: settings.upiId,
            merchantName: settings.upiMerchantName,
            amount: dueNow,
            orderCode: order.orderCode,
          })
        : null;
    const upiQrDataUrl = upiLink ? await generateUpiQrDataUrl(upiLink) : null;

    const whatsappUrl = buildWhatsAppLink(
      settings.whatsappNumber,
      getCustomerEnquiryMessage({ orderCode: order.orderCode })
    );

    // Hide internal admin notes from customer view!
    const { adminNotes: _hidden, ...safeOrder } = order;
    void _hidden;

    return NextResponse.json({
      order: safeOrder,
      upiLink,
      upiQrDataUrl,
      upiId: settings.upiId,
      whatsappUrl,
    });
  } catch (err) {
    console.error("POST /api/orders/track error:", err);
    return NextResponse.json({ error: "Failed to track order" }, { status: 500 });
  }
}
