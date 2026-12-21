import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOrderDetailByCodeAndMobile, requestOrderCancellation } from "@/lib/db";
import { getTrackingGrantFromCookie } from "@/lib/security";
import { cancellationRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const { orderCode } = await context.params;
    const code = orderCode.toUpperCase();
    const grant = await getTrackingGrantFromCookie();
    const user = await getCurrentUser();

    let order = null;
    if (grant && grant.orderCode === code) {
      order = getOrderDetailByCodeAndMobile(code, grant.mobile);
    }
    if (!order && user?.role === "customer" && user.mobile) {
      const candidate = getOrderDetailByCodeAndMobile(code, user.mobile);
      if (candidate && candidate.customerId === user.id) order = candidate;
    }

    if (!order) {
      return NextResponse.json(
        { error: "Please verify your order on the Track page first." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = cancellationRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Provide a cancellation reason" },
        { status: 400 }
      );
    }

    const updated = requestOrderCancellation(order.id, parsed.data.reason);
    if (!updated) {
      return NextResponse.json(
        { error: "This order can no longer be cancelled." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      message: "Cancellation request sent for manual admin review.",
      order: updated,
    });
  } catch (err) {
    console.error("POST cancel error:", err);
    return NextResponse.json({ error: "Could not submit cancellation request" }, { status: 500 });
  }
}
