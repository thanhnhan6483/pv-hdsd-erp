"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Building2, ListTree, FileText, Images, ArrowLeftRight, Settings, BookOpen } from "lucide-react";

const nav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/companies", label: "Quản lý công ty", icon: Building2 },
  { href: "/admin/menus", label: "Quản lý menu", icon: ListTree },
  { href: "/admin/articles", label: "Quản lý bài viết", icon: FileText },
  { href: "/admin/images", label: "Quản lý hình ảnh", icon: Images },
  { href: "/admin/import-export", label: "Nhập/Xuất dữ liệu", icon: ArrowLeftRight },
  { href: "/admin/settings", label: "Cài đặt", icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="no-print flex w-[250px] shrink-0 flex-col border-r border-[#d6dce5] bg-[#fafbfc]">
      <div className="flex h-14 items-center gap-2 border-b border-[#d6dce5] px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded bg-[#1565c0] text-white"><BookOpen size={16} /></div>
        <div>
          <div className="text-sm font-semibold text-[#1565c0]">HDSD Admin</div>
          <div className="text-[11px] text-[#5f6b7a]">Quản trị nội dung</div>
        </div>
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
