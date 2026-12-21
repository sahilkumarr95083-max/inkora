import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createReview, getOrderDetailByCodeAndMobile } from "@/lib/db";
import { getTrackingGrantFromCookie } from "@/lib/security";
import { reviewSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const { orderCode } = await context.params;
    const code = orderCode.toUpperCase();
    const body = await req.json();
    const parsed = reviewSchema.safeParse({ ...body, orderCode: code });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review input" },
        { status: 400 }
      );
    }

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
        { error: "Only verified customers can review their own orders." },
        { status: 403 }
      );
    }

    if (order.status !== "completed" && order.status !== "delivered") {
      return NextResponse.json(
        { error: "Reviews can only be submitted once your order is completed or delivered." },
        { status: 400 }
      );
    }

    if (order.review) {
      return NextResponse.json(
        { error: "A review has already been submitted for this order." },
        { status: 409 }
      );
    }

    const review = createReview({
      orderId: order.id,
      customerId: user?.id ?? order.customerId,
      customerName: order.customerName,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });

    return NextResponse.json(
      {
        review,
        message: "Thank you! Your review will appear on the homepage once approved by admin.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST review error:", err);
    return NextResponse.json({ error: "Could not submit review" }, { status: 500 });
  }
}
