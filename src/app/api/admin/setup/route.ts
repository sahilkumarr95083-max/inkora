import { NextRequest, NextResponse } from "next/server";
import {
  countAdminUsers,
  createSessionForUser,
  createUser,
  emailExists,
} from "@/lib/db";
import { setSessionCookie } from "@/lib/security";
import { z } from "zod";

export const dynamic = "force-dynamic";

const setupSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8, "Admin password must be at least 8 characters").max(100),
});

export async function POST(req: NextRequest) {
  try {
    // Permanently locked once an admin exists
    if ((await countAdminUsers()) > 0) {
      return NextResponse.json(
        { error: "Admin account is already configured. Please sign in normally." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid admin details" },
        { status: 400 }
      );
    }

    if (await emailExists(parsed.data.email)) {
      return NextResponse.json({ error: "That email is already registered." }, { status: 409 });
    }

    const admin = await createUser({
      role: "admin",
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      mobile: "9999999999",
      password: parsed.data.password,
    });

    const token = await createSessionForUser(admin.id, 7);
    await setSessionCookie(token);

    return NextResponse.json({ user: admin }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/setup error:", err);
    return NextResponse.json({ error: "Admin setup failed" }, { status: 500 });
  }
}
