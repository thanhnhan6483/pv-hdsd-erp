import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";
import { isLocalSession } from "@/lib/local-auth";
import { getAllUsers, createUser } from "@/lib/user-store";

async function checkAuth(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  return isLocalSession(token);
}

// GET /api/auth/users — danh sách tài khoản (không có passwordHash)
export async function GET(req: NextRequest) {
  if (!(await checkAuth(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const users = await getAllUsers();
  return NextResponse.json(users);
}

// POST /api/auth/users — tạo tài khoản mới
export async function POST(req: NextRequest) {
  if (!(await checkAuth(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username) return NextResponse.json({ error: "Tên đăng nhập không được để trống." }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: "Mật khẩu tối thiểu 6 ký tự." }, { status: 400 });
  try {
    const user = await createUser(username, password);
    return NextResponse.json(user, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Tạo tài khoản thất bại." }, { status: 409 });
  }
}
