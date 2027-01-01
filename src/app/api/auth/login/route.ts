import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { createLocalSession, getLocalCredentials, verifyLogin } from "@/lib/local-auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    // Phải có ít nhất tài khoản env được cấu hình
    const credentials = getLocalCredentials();
    if (!credentials) {
      return NextResponse.json(
        { error: "Cần cấu hình LOCAL_ADMIN_USERNAME và LOCAL_ADMIN_PASSWORD để đăng nhập." },
        { status: 503 },
      );
    }

    const ok = await verifyLogin(username, password);
    if (!ok) {
      return NextResponse.json({ error: "Tên đăng nhập hoặc mật khẩu không đúng." }, { status: 401 });
    }

    const token = await createLocalSession(username);
    const res = NextResponse.json({ ok: true, user: { username } });
    res.cookies.set(AUTH_COOKIE, token, sessionCookieOptions);
    return res;
  } catch (error) {
    console.error("[local auth] Login failed:", error);
    return NextResponse.json({ error: "Không thể đăng nhập vào workspace cục bộ." }, { status: 500 });
  }
}
