"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, LogIn, User, Eye, EyeOff } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(json?.error || "Mật khẩu không đúng.");
        return;
      }
      const next = search.get("next") || "/admin";
      router.replace(next.startsWith("/") ? next : "/admin");
      router.refresh();
    } catch {
      setErr("Không kết nối được máy chủ.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f9fb] px-4">
      <div className="w-full max-w-sm rounded-lg border border-[#d6dce5] bg-white p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-pv.png" alt="Phương Việt" className="h-20 w-20 rounded object-contain" />
          <div className="text-[15px] font-semibold leading-tight text-[#1565c0]">TÀI LIỆU HDSD PHẦN MỀM</div>
          <div className="text-[13px] text-[#5f6b7a]">Hướng dẫn sử dụng phần mềm</div>
        </div>

        <h1 className="mt-6 text-lg font-semibold text-[#1a1a1a]">Đăng nhập để tiếp tục</h1>
        <p className="mt-1 text-sm text-[#5f6b7a]">Nhập tài khoản quản trị để xem tài liệu và vào khu vực quản trị.</p>
        {process.env.NODE_ENV === "development" && (
          <p className="mt-2 text-xs text-[#7a8694]">Tài khoản cục bộ mặc định: admin / admin123</p>
        )}

        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-[#333]">Tên đăng nhập</span>
            <div className="relative">
              <User size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7a8694]" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="w-full rounded border border-[#d6dce5] py-2 pl-8 pr-3 text-[15px] outline-none focus:border-[#1565c0]"
                placeholder="Tên đăng nhập"
              />
            </div>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-[#333]">Mật khẩu</span>
            <div className="relative">
              <Lock size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7a8694]" />
              <input
                type={showPassword ? "text" : "password"}
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded border border-[#d6dce5] py-2 pl-8 pr-9 text-[15px] outline-none focus:border-[#1565c0]"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7a8694] hover:text-[#333]"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {err && <div className="rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{err}</div>}
          <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
            <LogIn size={16} /> {busy ? "Đang kiểm tra..." : "Đăng nhập"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-[#5f6b7a]">Đang tải...</div>}>
      <LoginForm />
    </Suspense>
  );
}
