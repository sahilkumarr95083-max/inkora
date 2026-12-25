import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { countAdminUsers, updateUserProfile } from "@/lib/db";
import { normalizeMobile, profileUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [user, adminCount] = await Promise.all([
      getCurrentUser(),
      countAdminUsers(),
    ]);
    return NextResponse.json({ user, hasAdmin: adminCount > 0 });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ error: "Failed to verify session" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details" },
        { status: 400 }
      );
    }
    const updated = await updateUserProfile(user.id, {
      fullName: parsed.data.fullName,
      mobile: normalizeMobile(parsed.data.mobile),
      collegeDepartment: parsed.data.collegeDepartment,
      yearSemester: parsed.data.yearSemester,
      preferredLang: parsed.data.preferredLang,
    });
    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("PATCH /api/auth/me error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
