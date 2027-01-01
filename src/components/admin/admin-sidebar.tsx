"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Building2, ListTree, FileText, Images, Settings, BookOpen } from "lucide-react";

const nav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/companies", label: "Quản lý đơn vị", icon: Building2 },
  { href: "/admin/menus", label: "Quản lý menu", icon: ListTree },
  { href: "/admin/images", label: "Quản lý hình ảnh", icon: Images },
  { href: "/admin/documents", label: "Quản lý tài liệu", icon: FileText },
  { href: "/admin/settings", label: "Cài đặt", icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="no-print flex w-[250px] shrink-0 flex-col border-r border-[#d6dce5] bg-[#fafbfc]">
      <div className="flex h-14 items-center gap-2 border-b border-[#d6dce5] px-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-pv.png" alt="Phương Việt" className="h-8 w-8 shrink-0 rounded object-contain" />
        <Link href="/" className="min-w-0 hover:no-underline" title="Về trang chủ">
          <div className="text-sm font-semibold text-[#1565c0]">HDSD Admin</div>
          <div className="text-[11px] text-[#5f6b7a]">Quản trị nội dung</div>
        </Link>
      </div>
      <nav className="flex-1 p-2">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={`mb-0.5 flex items-center gap-2.5 rounded px-3 py-2 text-sm hover:no-underline ${active ? "bg-[#e8f1fb] font-medium text-[#1565c0]" : "text-[#444] hover:bg-[#eef2f6]"}`}>
              <Icon size={16} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-[#d6dce5] p-3">
        <Link href="/" className="block rounded px-3 py-2 text-sm text-[#5f6b7a] hover:bg-[#eef2f6] hover:no-underline">← Xem trang public</Link>
      </div>
    </aside>
  );
}
