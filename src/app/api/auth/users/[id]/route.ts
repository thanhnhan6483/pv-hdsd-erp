import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";
import { isLocalSession } from "@/lib/local-auth";
import { updateUserPassword, deleteUser } from "@/lib/user-store";

async function checkAuth(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  return isLocalSession(token);
}

// PATCH /api/auth/users/[id] — đổi mật khẩu
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const password = typeof body?.password === "string" ? body.password : "";
  if (password.length < 6) return NextResponse.json({ error: "Mật khẩu tối thiểu 6 ký tự." }, { status: 400 });
  try {
    await updateUserPassword(id, password);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Cập nhật thất bại." }, { status: 404 });
  }
}

// DELETE /api/auth/users/[id] — xóa tài khoản
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    await deleteUser(id);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Xóa thất bại." }, { status: 404 });
  }
}
