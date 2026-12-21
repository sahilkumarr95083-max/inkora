import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/db";
import { clearSessionCookie, getSessionCookieToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST() {
  const token = await getSessionCookieToken();
  if (token) {
    deleteSession(token);
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
