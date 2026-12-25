import { NextResponse } from "next/server";
import {
  getOrderDetailByCodeAndCustomer,
  getOrderDetailByCodeAndMobile,
  getUserBySessionToken,
} from "./db";
import { getSessionCookieToken, getTrackingGrantFromCookie } from "./security";
import type { OrderDetail, UserProfile } from "./types";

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

export async function resolveVerifiedCustomerOrder(
  orderCode: string
): Promise<{ order: OrderDetail; user: UserProfile | null } | null> {
  const code = orderCode.toUpperCase();
  const [grant, user] = await Promise.all([
    getTrackingGrantFromCookie(),
    getCurrentUser(),
  ]);

  let order: OrderDetail | null = null;
  if (grant && grant.orderCode === code) {
    order = await getOrderDetailByCodeAndMobile(code, grant.mobile);
  }
  if (!order && user?.role === "customer") {
    order = await getOrderDetailByCodeAndCustomer(code, user.id);
  }
  if (!order) return null;
  return { order, user };
}
