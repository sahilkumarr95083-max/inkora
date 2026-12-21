import { NextResponse } from "next/server";
import { getUserBySessionToken } from "./db";
import { getSessionCookieToken } from "./security";
import type { UserProfile } from "./types";

export async function getCurrentUser(): Promise<UserProfile | null> {
  const token = await getSessionCookieToken();
  if (!token) return null;
  return getUserBySessionToken(token);
}

export async function requireUser(): Promise<
  { user: UserProfile } | { response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: UserProfile } | { response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      response: NextResponse.json({ error: "Admin sign-in required" }, { status: 401 }),
    };
  }
  if (user.role !== "admin") {
    return {
      response: NextResponse.json({ error: "Forbidden — admin access only" }, { status: 403 }),
    };
  }
  return { user };
}
