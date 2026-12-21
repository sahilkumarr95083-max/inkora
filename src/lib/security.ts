import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";

export const DATA_DIR = path.join(process.cwd(), ".inkora-data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const SESSION_COOKIE_NAME = "inkora_session";
export const TRACK_COOKIE_NAME = "inkora_track";
export const LANG_COOKIE_NAME = "inkora_lang";

export function isSupabaseMode(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  // Persist a strong generated local secret so sessions survive restarts without hardcoding secrets
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const secretFile = path.join(DATA_DIR, ".secret");
  if (fs.existsSync(secretFile)) {
    const existing = fs.readFileSync(secretFile, "utf8").trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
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
