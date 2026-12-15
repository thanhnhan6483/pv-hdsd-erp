"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, FolderTree, FileText, FileCheck, FilePenLine } from "lucide-react";
import { getAllCompanies, getAllArticles } from "@/lib/workspace/repo";
import { countMenuGroups } from "@/lib/data/menu-utils";
import { db } from "@/lib/workspace/db";

export default function AdminDashboard() {
  const [stats, setStats] = useState({ companies: 0, groups: 0, articles: 0, published: 0, draft: 0 });
  useEffect(() => {
    (async () => {
      const companies = await getAllCompanies();
      const articles = await getAllArticles();
      const menus = await db.menus.toArray();
      let groups = 0;
      for (const m of menus) groups += countMenuGroups(m.items || []);
      setStats({
        companies: companies.length,
        groups,
        articles: articles.length,
        published: articles.filter((a) => a.status === "published").length,
        draft: articles.filter((a) => a.status === "draft").length,
      });
    })();
  }, []);

  const cards = [
    { label: "Tổng số công ty", value: stats.companies, icon: Building2, color: "#1565c0", href: "/admin/companies" },
    { label: "Tổng số phân hệ", value: stats.groups, icon: FolderTree, color: "#6a4fb6", href: "/admin/menus" },
    { label: "Tổng số bài viết", value: stats.articles, icon: FileText, color: "#455a64", href: "/admin/articles" },
    { label: "Bài đã xuất bản", value: stats.published, icon: FileCheck, color: "#2e7d32", href: "/admin/articles" },
    { label: "Bài bản nháp", value: stats.draft, icon: FilePenLine, color: "#ef6c00", href: "/admin/articles" },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Dashboard</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Tổng quan hệ thống hướng dẫn sử dụng phần mềm.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} href={c.href} className="rounded-lg border border-[#d6dce5] bg-white p-5 hover:border-[#b9cce0] hover:no-underline">
              <div className="flex items-center justify-between">
                <div className="text-sm text-[#5f6b7a]">{c.label}</div>
                <div className="rounded-md p-2" style={{ background: `${c.color}14`, color: c.color }}><Icon size={18} /></div>
              </div>
              <div className="mt-3 text-3xl font-semibold text-[#1a1a1a]">{c.value}</div>
            </Link>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Thao tác nhanh</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/admin/companies" className="rounded border border-[#1565c0] px-4 py-2 text-sm font-medium text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline">Quản lý công ty</Link>
            <Link href="/admin/menus" className="rounded border border-[#1565c0] px-4 py-2 text-sm font-medium text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline">Quản lý menu</Link>
            <Link href="/admin/articles" className="rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] hover:no-underline">Tạo / sửa bài viết</Link>
            <Link href="/admin/import-export" className="rounded border border-[#d6dce5] px-4 py-2 text-sm font-medium text-[#444] hover:bg-[#f5f7fa] hover:no-underline">Nhập / Xuất dữ liệu</Link>
          </div>
        </div>
        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Quy trình cập nhật nội dung</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#444]">
            <li>Soạn thảo/cập nhật công ty, menu, bài viết trong khu vực quản trị (lưu local trên trình duyệt).</li>
            <li>Vào <span className="font-medium">Nhập/Xuất dữ liệu</span> để xuất gói ZIP (data + public/uploads).</li>
            <li>Giải nén và copy vào dự án, commit & push lên GitHub để Vercel triển khai.</li>
            <li>Dùng chức năng Nhập dữ liệu để tiếp tục chỉnh sửa trên máy khác.</li>
          </ol>
          <p className="mt-3 text-xs text-[#7a8694]">Lưu ý: Vercel không ghi file runtime. Workspace admin là bản làm việc cục bộ; dữ liệu chính thức nằm trong thư mục <code>/data</code> và <code>/public/uploads</code> của repo.</p>
        </div>
      </div>
    </div>
  );
}
