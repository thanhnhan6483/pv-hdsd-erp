import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, getLaravelApiUrl } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (token) {
    try {
      await fetch(`${getLaravelApiUrl()}/api/auth/logout`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất, vẫn xóa cookie phía FE.
    }
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
