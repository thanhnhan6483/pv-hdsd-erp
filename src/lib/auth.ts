// Auth dùng chung cho Node runtime và Edge middleware (chỉ dùng Web Crypto).

export const AUTH_COOKIE = "hdsd_auth";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 ngày

function authSecret(): string {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "hdsd-dev-insecure-secret";
}

function hex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmac(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(authSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`auth:${payload}`));
  return hex(sig);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function digestHex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return hex(buf);
}

export async function isAdminPassword(password: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false; // chưa cấu hình mật khẩu thì từ chối hết
  return safeEqual(await digestHex(password), await digestHex(expected));
}

// Tài khoản cố định: mặc định ntnhan, có thể ghi đè bằng ADMIN_USERNAME trong .env.local.
export function expectedUsername(): string {
  return process.env.ADMIN_USERNAME || "ntnhan";
}

export async function areCredentialsValid(username: string, password: string): Promise<boolean> {
  if (!username || username.trim().toLowerCase() !== expectedUsername().toLowerCase()) return false;
  return isAdminPassword(password);
}

export async function createSessionToken(): Promise<string> {
  const exp = String(Date.now() + MAX_AGE_SECONDS * 1000);
  return `${exp}.${await hmac(exp)}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;
  const exp = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d+$/.test(exp)) return false;
  if (Number(exp) <= Date.now()) return false;
  return safeEqual(sig, await hmac(exp));
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_SECONDS,
  secure: process.env.NODE_ENV === "production",
};
