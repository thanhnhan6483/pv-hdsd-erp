"use client";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { useWorkspaceSeed } from "@/lib/workspace/use-workspace";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { ready, error } = useWorkspaceSeed();
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };
  return (
    <div className="flex min-h-screen bg-[#f6f8fb]">
      <AdminSidebar />
      <div className="min-w-0 flex-1">
        <div className="border-b border-[#d6dce5] bg-white px-6 py-3">
          <div className="flex w-full items-center justify-between gap-3">
            <div className="text-sm text-[#5f6b7a]">TRANG QUẢN TRỊ NỘI DUNG</div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#7a8694]">{ready ? (error ? `Lỗi dữ liệu: ${error}` : "JSON cục bộ đã sẵn sàng") : "Đang tải dữ liệu..."}</span>
              <button type="button" onClick={logout} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2.5 py-1 text-xs text-[#444] hover:bg-[#f5f7fa]" title="Đăng xuất">
                <LogOut size={13} /> Đăng xuất
              </button>
            </div>
          </div>
        </div>
        <div className="w-full p-6">
          {!ready ? <div className="rounded border border-[#d6dce5] bg-white p-6 text-sm text-[#5f6b7a]">Đang khởi tạo workspace...</div> : children}
        </div>
      </div>
    </div>
  );
}
