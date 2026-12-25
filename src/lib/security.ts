import crypto from "crypto";
import path from "path";
import { cookies } from "next/headers";

export const DATA_DIR = path.join(process.cwd(), ".inkora-data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const SESSION_COOKIE_NAME = "inkora_session";
export const TRACK_COOKIE_NAME = "inkora_track";
export const LANG_COOKIE_NAME = "inkora_lang";

const globalForDevSecret = globalThis as unknown as {
  __inkoraDevSecret?: string;
};

export function isSupabaseMode(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function isProductionRuntime(): boolean {
  return (
    process.env.VERCEL === "1" ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
    process.env.NODE_ENV === "production"
  );
}

export function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (isProductionRuntime() || isSupabaseMode()) {
    throw new Error(
      "SESSION_SECRET environment variable is missing or shorter than 16 characters. Set a strong SESSION_SECRET in your environment variables."
    );
  }

  // Local development only: keep an ephemeral in-memory secret without writing to disk
  if (!globalForDevSecret.__inkoraDevSecret) {
    globalForDevSecret.__inkoraDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForDevSecret.__inkoraDevSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(hexKey, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function signSessionToken(userId: string, ttlDays = 7): string {
  const now = Date.now();
  const payload = JSON.stringify({
    sub: userId,
    iat: now,
    exp: now + ttlDays * 24 * 60 * 60 * 1000,
    jti: crypto.randomBytes(12).toString("hex"),
  });
  const encoded = Buffer.from(payload).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `v1.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): { userId: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== "v1") return null;
    const [, encoded, sig] = parts;
    if (!encoded || !sig) return null;
    const expected = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    if (!parsed.sub || typeof parsed.sub !== "string") return null;
    return { userId: parsed.sub };
  } catch {
    return null;
  }
}

export function signTrackingGrant(orderCode: string, mobile: string): string {
  const payload = JSON.stringify({
    orderCode: orderCode.toUpperCase(),
    mobile,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  });
  const encoded = Buffer.from(payload).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyTrackingGrant(
  token: string
): { orderCode: string; mobile: string } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    if (!parsed.orderCode || !parsed.mobile) return null;
    return { orderCode: String(parsed.orderCode), mobile: String(parsed.mobile) };
  } catch {
    return null;
  }
}

function shouldUseSecureCookie(): boolean {
  return (
    process.env.VERCEL === "1" ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"))
  );
}

export async function setSessionCookie(token: string, maxAgeSeconds = 60 * 60 * 24 * 7) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionCookieToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function addTrackingGrantCookie(orderCode: string, mobile: string) {
  const cookieStore = await cookies();
  const token = signTrackingGrant(orderCode, mobile);
  cookieStore.set(TRACK_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function getTrackingGrantFromCookie(): Promise<{
  orderCode: string;
  mobile: string;
} | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(TRACK_COOKIE_NAME)?.value;
  if (!raw) return null;
  return verifyTrackingGrant(raw);
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function escapeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}
