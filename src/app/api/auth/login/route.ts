import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, getLaravelApiUrl, sessionCookieOptions } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let username = "";
  let password = "";
  try {
    const body = await req.json();
    username = String(body?.username || "").trim();
    password = String(body?.password || "");
  } catch {
    username = "";
    password = "";
  }

  try {
    const upstream = await fetch(`${getLaravelApiUrl()}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });

    const json = await upstream.json().catch(() => ({}));
    if (!upstream.ok || !json?.token) {
      return NextResponse.json(
        { error: json?.error || json?.message || "Tên đăng nhập hoặc mật khẩu không đúng." },
        { status: upstream.status === 422 ? 401 : upstream.status || 401 },
      );
    }

    const res = NextResponse.json({ ok: true, user: json.user ?? null });
    res.cookies.set(AUTH_COOKIE, String(json.token), sessionCookieOptions);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Không kết nối được máy chủ Laravel API. Hãy kiểm tra BE đã chạy chưa." },
      { status: 502 },
    );
  }
}
