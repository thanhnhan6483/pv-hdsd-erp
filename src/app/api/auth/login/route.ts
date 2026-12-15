import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, areCredentialsValid, createSessionToken, sessionCookieOptions } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let username = "";
  let password = "";
  try {
    const body = await req.json();
    username = String(body?.username || "");
    password = String(body?.password || "");
  } catch {
    username = "";
    password = "";
  }
  if (!process.env.ADMIN_PASSWORD) {
    return NextResponse.json(
      { error: "Chưa cấu hình mật khẩu. Hãy đặt biến môi trường ADMIN_PASSWORD trong file .env.local rồi restart dev server." },
      { status: 500 },
    );
  }
  if (!(await areCredentialsValid(username, password))) {
    return NextResponse.json({ error: "Tên đăng nhập hoặc mật khẩu không đúng." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, await createSessionToken(), sessionCookieOptions);
  return res;
}
