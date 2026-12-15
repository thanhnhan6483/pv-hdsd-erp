import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip } from "lucide-react";
import { getAllCompanySlugs, getCompanyBySlug, getMenu, getArticles } from "@/lib/data/server";
import { findArticleLocation, flattenArticles, getPrevNext } from "@/lib/data/menu-utils";
import { renderContentToHtml } from "@/lib/editor/render";
import { PrevNext } from "@/components/doc/prev-next";
import { ArticleActions } from "@/components/doc/article-actions";
import type { GroupNode } from "@/lib/data/types";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const slugs = await getAllCompanySlugs();
  const params: { company: string; segments: string[] }[] = [];
  for (const companySlug of slugs) {
    const company = await getCompanyBySlug(companySlug);
    if (!company) continue;
    const menu = await getMenu(company.id);
    const walk = (nodes: any[], parent: string[]) => {
      for (const node of nodes) {
        if (node.hidden) continue;
        if (node.type === "group") {
          walk(node.children || [], [...parent, node.slug]);
        } else if (node.type === "article") {
          params.push({ company: companySlug, segments: [...parent, node.slug] });
        }
      }
    };
    walk(menu.items, []);
  }
  return params;
}

export async function generateMetadata({ params }: { params: Promise<{ company: string; segments: string[] }> }) {
  const { company: companySlug, segments } = await params;
  const company = await getCompanyBySlug(companySlug);
  if (!company) return { title: "Không tìm thấy" };
  const menu = await getMenu(company.id);
  const loc = findArticleLocation(menu, segments[segments.length - 1], segments);
  if (!loc) return { title: company.name };
  const articles = await getArticles(company.id);
  const article = articles.find((a) => a.id === loc.articleNode.articleId && a.companyId === company.id);
  if (!article) return { title: company.name };
  return {
    title: `${article.title} - ${company.name} - HDSD`,
    description: article.description || `Hướng dẫn ${article.title}`,
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ company: string; segments: string[] }> }) {
  const { company: companySlug, segments } = await params;
  const company = await getCompanyBySlug(companySlug);
  if (!company) notFound();

  const menu = await getMenu(company.id);
  const loc = findArticleLocation(menu, segments[segments.length - 1] || "", segments);
  if (!loc) notFound();

  const articles = await getArticles(company.id);
  const article = articles.find((a) => a.id === loc.articleNode.articleId);
  if (!article) notFound();
  if (article.companyId !== company.id) notFound();
  if (article.status !== "published") notFound();
  if (article.slug !== segments[segments.length - 1]) notFound();

  const flat = flattenArticles(menu, company.slug).filter((ref) => {
    const a = articles.find((x) => x.id === ref.articleId);
    return a?.status === "published" && a.companyId === company.id;
  });
  const { prev, next } = getPrevNext(flat, article.id);

  const html = renderContentToHtml(article.content);

  return (
    <main className="min-w-0 flex-1">
      <div className="w-full px-6 py-6 lg:px-10">
        <article className="min-w-0 w-full">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d6dce5] pb-4">
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold leading-tight text-[#1a1a1a]">{article.title}</h1>
            </div>
            <ArticleActions />
          </div>

          <div className="doc-content mt-6" dangerouslySetInnerHTML={{ __html: html }} />

          {(article.attachments || []).length > 0 && (
            <section className="no-print mt-8 rounded-lg border border-[#d6dce5] bg-[#f8fafc] p-4">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#1a1a1a]"><Paperclip size={16} className="text-[#1565c0]" /> Tài liệu đính kèm</h2>
              <ul className="mt-3 space-y-2">
                {(article.attachments || []).map((att) => (
                  <li key={att.path}>
                    <a href={att.path} download={att.name} className="inline-flex min-w-0 items-center gap-2 rounded border border-[#d6dce5] bg-white px-3 py-2 text-[15px] text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline">
                      <Paperclip size={15} className="shrink-0" />
                      <span className="truncate">{att.name}</span>
                      {att.size ? <span className="shrink-0 text-xs text-[#7a8694]">{(att.size / 1024 / 1024) >= 1 ? `${(att.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(att.size / 1024))} KB`}</span> : null}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#e5eaf0] pt-3 text-[15px]">
            <Link href={`/c/${company.slug}`} className="inline-flex items-center gap-1 text-[#1565c0] hover:underline">
              <ArrowLeft size={15} /> Mục lục
            </Link>
            <PrevNext prev={prev} next={next} />
          </div>
        </article>
      </div>
    </main>
  );
}
