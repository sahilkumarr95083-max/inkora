import { NextRequest, NextResponse } from "next/server";
import { resolveVerifiedCustomerOrder } from "@/lib/auth";
import { requestOrderCancellation } from "@/lib/db";
import { cancellationRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const { orderCode } = await context.params;
    const resolved = await resolveVerifiedCustomerOrder(orderCode);

    if (!resolved) {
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

    const updated = await requestOrderCancellation(resolved.order.id, parsed.data.reason);
    if (!updated) {
      return NextResponse.json(
        { error: "This order can no longer be cancelled." },
        { status: 400 }
      );
    }

    const { adminNotes: _hidden, ...safeOrder } = updated;
    void _hidden;

    return NextResponse.json({
      message: "Cancellation request sent for manual admin review.",
      order: safeOrder,
    });
  } catch (err) {
    console.error("POST cancel error:", err);
    return NextResponse.json({ error: "Could not submit cancellation request" }, { status: 500 });
  }
}
