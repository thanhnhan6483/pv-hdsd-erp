// Helpers cho xác thực giữa Next.js và Laravel Sanctum API.

export const AUTH_COOKIE = "hdsd_auth";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 ngày

export function getLaravelApiUrl(): string {
  return (process.env.LARAVEL_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
}

export function isValidSanctumTokenFormat(token: string | undefined | null): boolean {
  if (!token) return false;
  return /^\d+\|[A-Za-z0-9_-]{20,}$/.test(token.trim());
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_SECONDS,
  secure: process.env.NODE_ENV === "production",
};
