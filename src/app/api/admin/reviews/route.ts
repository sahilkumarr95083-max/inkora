import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { deleteReview, listAllReviews, updateReviewStatus } from "@/lib/db";
import { z } from "zod";

export const dynamic = "force-dynamic";

const reviewActionSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["pending", "approved", "rejected"]),
  adminNote: z.string().max(300).optional().default(""),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    return NextResponse.json({ reviews: await listAllReviews() });
  } catch (err) {
    console.error("GET /api/admin/reviews error:", err);
    return NextResponse.json({ error: "Failed to load reviews" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const body = await req.json();
    const parsed = reviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid review update" }, { status: 400 });
    }
    const updated = await updateReviewStatus(
      parsed.data.id,
      parsed.data.status,
      parsed.data.adminNote
    );
    if (!updated) return NextResponse.json({ error: "Review not found" }, { status: 404 });
    return NextResponse.json({ review: updated });
  } catch (err) {
    console.error("PATCH /api/admin/reviews error:", err);
    return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    return NextResponse.json({ ok: await deleteReview(id) });
  } catch (err) {
    console.error("DELETE /api/admin/reviews error:", err);
    return NextResponse.json({ error: "Failed to delete review" }, { status: 500 });
  }
}
