import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronRight, FileText, FolderOpen } from "lucide-react";
import { getCompanyBundleBySlug } from "@/lib/data/server";
import type { GroupNode, ArticleNode, MenuNode } from "@/lib/data/types";
import { flattenArticles } from "@/lib/data/menu-utils";
import { ArticleActions } from "@/components/doc/article-actions";

export const dynamic = "force-dynamic";

function countArticlesRecursive(nodes: MenuNode[]): number {
  let total = 0;
  for (const n of nodes) {
    if (n.hidden) continue;
    if (n.type === "article") total += 1;
    else if (n.type === "group") total += countArticlesRecursive((n as GroupNode).children || []);
  }
  return total;
}

export default async function CompanyIndexPage({ params }: { params: Promise<{ company: string }> }) {
  const { company: companySlug } = await params;
  const bundle = await getCompanyBundleBySlug(companySlug);
  if (!bundle) notFound();
  const { company, menu } = bundle;
  const flat = flattenArticles(menu, company.slug);

  return (
    <main className="min-w-0 h-full flex-1 overflow-y-auto">
      <div className="border-b border-[#d6dce5] bg-[#f8fafc] px-4 py-4 md:px-6">
        <div className="mx-auto max-w-5xl text-center">
          <h1 className="text-xl font-semibold text-[#1565c0] md:text-2xl">TÀI LIỆU HƯỚNG DẪN SỬ DỤNG PHẦN MỀM</h1>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-5 md:px-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold uppercase tracking-wide text-[#1a1a1a]">Mục lục</h2>
          <ArticleActions compact />
        </div>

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
  const articleCount = countArticlesRecursive(children);
  return (
    <section className="rounded-md border border-[#d6dce5] bg-white">
      <div className="flex items-center gap-2 border-b border-[#eef2f6] px-4 py-3">
        <BookOpen size={18} className="text-[#1565c0]" />
        <h3 className="text-base font-semibold text-[#1a1a1a]">{node.title}</h3>
        <span className="ml-auto text-sm text-[#7a8694]">{articleCount} bài</span>
      </div>
      {children.length > 0 ? (
        <ul className="divide-y divide-[#f0f3f6]">
          {children.map((child) => (
            <GroupChildRow key={child.id} node={child} companySlug={companySlug} parentPath={`/${node.slug}`} depth={0} />
          ))}
        </ul>
      ) : (
        <div className="px-4 py-3 text-[15px] text-[#7a8694]">Chưa có bài viết.</div>
      )}
    </section>
  );
}

function GroupChildRow({
  node,
  companySlug,
  parentPath,
  depth,
}: {
  node: MenuNode;
  companySlug: string;
  parentPath: string;
  depth: number;
}) {
  if (node.type === "article") {
    const a = node as ArticleNode;
    return (
      <li>
        <Link
          href={`/c/${companySlug}${parentPath}/${a.slug}`}
          className="flex items-center justify-between py-2.5 pr-4 text-[15px] text-[#333] hover:bg-[#f8fbff] hover:no-underline"
          style={{ paddingLeft: `${16 + depth * 20}px` }}
        >
          <span className="flex items-center gap-2">
            <FileText size={16} className="shrink-0 text-[#7a8694]" />
            {a.title}
          </span>
          <ChevronRight size={16} className="shrink-0 text-[#b0bac5]" />
        </Link>
      </li>
    );
  }

  if (node.type === "group") {
    const g = node as GroupNode;
    const subChildren = (g.children || []).filter((c) => !c.hidden);
    const nextPath = `${parentPath}/${g.slug}`;
    return (
      <li>
        <div
          className="flex items-center gap-2 bg-[#fafbfd] py-2 pr-4 text-[15px] font-medium text-[#333]"
          style={{ paddingLeft: `${16 + depth * 20}px` }}
        >
          <FolderOpen size={16} className="shrink-0 text-[#7a8694]" />
          <span>{g.title}</span>
          <span className="ml-auto text-xs font-normal text-[#7a8694]">{countArticlesRecursive(subChildren)} bài</span>
        </div>
        {subChildren.length > 0 && (
          <ul className="divide-y divide-[#f0f3f6] border-t border-[#f0f3f6]">
            {subChildren.map((sub) => (
              <GroupChildRow key={sub.id} node={sub} companySlug={companySlug} parentPath={nextPath} depth={depth + 1} />
            ))}
          </ul>
        )}
      </li>
    );
  }

  return null;
}
