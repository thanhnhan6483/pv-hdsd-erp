import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, getLaravelApiUrl } from "@/lib/auth";

// PATCH /api/auth/users/[id] — đổi mật khẩu trên Laravel MySQL
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  try {
    const upstream = await fetch(`${getLaravelApiUrl()}/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const json = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: json?.error || json?.message || "Đổi mật khẩu thất bại." },
        { status: upstream.status },
      );
    }
    return NextResponse.json(json, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: "Không kết nối được máy chủ Laravel API." }, { status: 502 });
  }
}

// DELETE /api/auth/users/[id] — xóa tài khoản trên Laravel MySQL
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const { id } = await params;

  try {
    const upstream = await fetch(`${getLaravelApiUrl()}/api/admin/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    const json = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: json?.error || json?.message || "Xóa tài khoản thất bại." },
        { status: upstream.status },
      );
    }
    return NextResponse.json(json, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: "Không kết nối được máy chủ Laravel API." }, { status: 502 });
  }
}
