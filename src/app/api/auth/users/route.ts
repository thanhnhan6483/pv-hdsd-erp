import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, getLaravelApiUrl } from "@/lib/auth";

// GET /api/auth/users — danh sách tài khoản từ Laravel MySQL
export async function GET(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  try {
    const upstream = await fetch(`${getLaravelApiUrl()}/api/admin/users`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    const json = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { error: json?.error || json?.message || "Không tải được danh sách tài khoản." },
        { status: upstream.status },
      );
    }
    return NextResponse.json(Array.isArray(json?.users) ? json.users : []);
  } catch {
    return NextResponse.json({ error: "Không kết nối được máy chủ Laravel API." }, { status: 502 });
  }
}

// POST /api/auth/users — tạo tài khoản mới trên Laravel MySQL
export async function POST(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const body = await req.json().catch(() => ({}));

  try {
    const upstream = await fetch(`${getLaravelApiUrl()}/api/admin/users`, {
      method: "POST",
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
        { error: json?.error || json?.message || "Tạo tài khoản thất bại." },
        { status: upstream.status },
      );
    }
    return NextResponse.json(json?.user ?? json, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: "Không kết nối được máy chủ Laravel API." }, { status: 502 });
  }
}
