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
  if (!(await areCredentialsValid(username, password))) {
    return NextResponse.json({ error: "Tên đăng nhập hoặc mật khẩu không đúng." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, await createSessionToken(), sessionCookieOptions);
  return res;
}
