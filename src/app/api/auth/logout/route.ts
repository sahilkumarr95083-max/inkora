import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/db";
import { clearSessionCookie, getSessionCookieToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const token = await getSessionCookieToken();
    if (token) {
      await deleteSession(token);
    }
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/auth/logout error:", err);
    await clearSessionCookie().catch(() => {});
    return NextResponse.json({ ok: true });
  }
}
