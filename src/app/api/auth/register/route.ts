import { NextRequest, NextResponse } from "next/server";
import { createSession, createUser, findUserWithPasswordByEmail } from "@/lib/db";
import { generateSessionToken, setSessionCookie } from "@/lib/security";
import { normalizeMobile, registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const existing = findUserWithPasswordByEmail(parsed.data.email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const user = createUser({
      role: "customer", // ALWAYS customer — never allow self-registering as admin
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      mobile: normalizeMobile(parsed.data.mobile),
      password: parsed.data.password,
      collegeDepartment: parsed.data.collegeDepartment,
      yearSemester: parsed.data.yearSemester,
    });

    const token = generateSessionToken();
    createSession(user.id, token, 7);
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
