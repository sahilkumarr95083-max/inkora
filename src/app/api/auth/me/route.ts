import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { countAdminUsers, updateUserProfile } from "@/lib/db";
import { normalizeMobile, profileUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const hasAdmin = countAdminUsers() > 0;
  return NextResponse.json({ user, hasAdmin });
}

export async function PATCH(req: NextRequest) {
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
  const updated = updateUserProfile(user.id, {
    fullName: parsed.data.fullName,
    mobile: normalizeMobile(parsed.data.mobile),
    collegeDepartment: parsed.data.collegeDepartment,
    yearSemester: parsed.data.yearSemester,
    preferredLang: parsed.data.preferredLang,
  });
  return NextResponse.json({ user: updated });
}
