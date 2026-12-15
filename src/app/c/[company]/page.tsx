import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronRight, FileText, FolderOpen } from "lucide-react";
import { getAllCompanySlugs, getCompanyBySlug, getMenu } from "@/lib/data/server";
import type { GroupNode, ArticleNode } from "@/lib/data/types";
import { flattenArticles } from "@/lib/data/menu-utils";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const slugs = await getAllCompanySlugs();
  return slugs.map((company) => ({ company }));
}

export default async function CompanyIndexPage({ params }: { params: Promise<{ company: string }> }) {
  const { company: companySlug } = await params;
  const company = await getCompanyBySlug(companySlug);
  if (!company) notFound();
  const menu = await getMenu(company.id);
  const flat = flattenArticles(menu, company.slug);

  return (
    <main className="min-w-0 flex-1">
      <div className="border-b border-[#d6dce5] bg-[#f8fafc] px-6 py-4">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">TÀI LIỆU HƯỚNG DẪN SỬ DỤNG PHẦN MỀM</h1>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-5">
        <h2 className="mb-4 text-[15px] font-semibold uppercase tracking-wide text-[#5f6b7a]">Mục lục</h2>

        <div className="space-y-4">
          {menu.items.filter((n) => !n.hidden && n.type === "group").map((node) => (
            <GroupCard key={node.id} node={node as GroupNode} companySlug={company.slug} />
          ))}
        </div>

        {flat.length === 0 && (
          <div className="mt-6 rounded border border-dashed border-[#d6dce5] p-6 text-center text-[15px] text-[#7a8694]">
            Chưa có bài viết nào được xuất bản.
          </div>
        )}
      </div>
    </main>
  );
}

function GroupCard({ node, companySlug }: { node: GroupNode; companySlug: string }) {
  const children = (node.children || []).filter((c) => !c.hidden);
  return (
    <section className="rounded-md border border-[#d6dce5] bg-white">
      <div className="flex items-center gap-2 border-b border-[#eef2f6] px-4 py-3">
        <BookOpen size={18} className="text-[#1565c0]" />
        <h3 className="text-base font-semibold text-[#1a1a1a]">{node.title}</h3>
        <span className="ml-auto text-sm text-[#7a8694]">{children.filter(c=>c.type==='article').length} bài</span>
      </div>
      {children.length > 0 ? (
        <ul className="divide-y divide-[#f0f3f6]">
          {children.map((child) => (
            <li key={child.id}>
              {child.type === 'article' ? (
                <Link href={`/c/${companySlug}/${node.slug}/${(child as ArticleNode).slug}`} className="flex items-center justify-between px-4 py-2.5 text-[15px] text-[#333] hover:bg-[#f8fbff] hover:no-underline">
                  <span className="flex items-center gap-2"><FileText size={16} className="text-[#7a8694]" />{child.title}</span>
                  <ChevronRight size={16} className="text-[#b0bac5]" />
                </Link>
              ) : (
                <div className="px-4 py-2.5 text-[15px] text-[#333]">
                  <div className="flex items-center gap-2 font-medium"><FolderOpen size={16} className="text-[#7a8694]" />{child.title}</div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 py-3 text-[15px] text-[#7a8694]">Chưa có bài viết.</div>
      )}
    </section>
  );
}
