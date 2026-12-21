import { NextRequest, NextResponse } from "next/server";
import { createSession, findUserWithPasswordByEmail } from "@/lib/db";
import { generateSessionToken, setSessionCookie, verifyPassword } from "@/lib/security";
import { loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const requireAdminRole = Boolean(body?.requireAdmin);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const found = findUserWithPasswordByEmail(parsed.data.email);
    if (!found || !verifyPassword(parsed.data.password, found.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (requireAdminRole && found.user.role !== "admin") {
      return NextResponse.json(
        { error: "This login is restricted to Inkora administrators." },
        { status: 403 }
      );
    }

    const token = generateSessionToken();
    createSession(found.user.id, token, 7);
    await setSessionCookie(token);

    return NextResponse.json({ user: found.user });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ error: "Sign in failed" }, { status: 500 });
  }
}
