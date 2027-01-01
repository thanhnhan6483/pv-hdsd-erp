// Helpers cho xác thực phiên quản trị cục bộ.

export const AUTH_COOKIE = "hdsd_auth";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 ngày

export function isValidLocalTokenFormat(token: string | undefined | null): boolean {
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
