import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUploadedFileById, readUploadedFile } from "@/lib/db";
import { getTrackingGrantFromCookie } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const meta = await getUploadedFileById(id);
    if (!meta) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const [user, grant] = await Promise.all([
      getCurrentUser(),
      getTrackingGrantFromCookie(),
    ]);

    const isAdmin = user?.role === "admin";
    const isOwner = Boolean(
      user && meta.orderCustomerId && user.id === meta.orderCustomerId
    );
    const hasGrant = Boolean(
      grant && grant.orderCode === meta.orderCode && grant.mobile === meta.orderMobile
    );

    if (!isAdmin && !isOwner && !hasGrant) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const bytes = await readUploadedFile(meta.storedPath, meta.purpose);
    if (!bytes) {
      return NextResponse.json({ error: "File not found in storage" }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": meta.mimeType,
        "Content-Disposition": `inline; filename="${meta.originalName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/files/[id] error:", err);
    return NextResponse.json({ error: "Failed to read file" }, { status: 500 });
  }
}
