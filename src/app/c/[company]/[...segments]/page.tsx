import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip, Download } from "lucide-react";
import { getCompanyBundleBySlug } from "@/lib/data/server";
import { findArticleLocation, flattenArticles, getPrevNext } from "@/lib/data/menu-utils";
import { renderContentToHtml } from "@/lib/editor/render";
import { PrevNext } from "@/components/doc/prev-next";
import { ArticleActions } from "@/components/doc/article-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ company: string; segments: string[] }> }) {
  const { company: companySlug, segments } = await params;
  const bundle = await getCompanyBundleBySlug(companySlug);
  if (!bundle) return { title: "Không tìm thấy" };
  const { company, menu, articles } = bundle;
  const loc = findArticleLocation(menu, segments[segments.length - 1], segments);
  if (!loc) return { title: company.name };
  const article = articles.find((a) => a.id === loc.articleNode.articleId && a.companyId === company.id);
  if (!article) return { title: company.name };
  return {
    title: `${article.title} - ${company.name} - HDSD`,
    description: article.description || `Hướng dẫn ${article.title}`,
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ company: string; segments: string[] }> }) {
  const { company: companySlug, segments } = await params;
  const bundle = await getCompanyBundleBySlug(companySlug);
  if (!bundle) notFound();
  const { company, menu, articles } = bundle;

  const loc = findArticleLocation(menu, segments[segments.length - 1] || "", segments);
  if (!loc) notFound();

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
    <main className="flex min-w-0 h-full flex-1 flex-col overflow-hidden">
      {/* Header cố định */}
      <div className="shrink-0 border-b border-[#d6dce5] px-4 py-3 lg:px-10 lg:py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-xl font-semibold leading-tight text-[#1a1a1a] lg:text-[26px]">{article.title}</h1>
          <div className="no-print"><ArticleActions compact /></div>
        </div>
      </div>

      {/* Nội dung cuộn */}
      <div className="flex-1 overflow-y-auto px-4 py-5 lg:px-10 lg:py-6">
        <article className="min-w-0 w-full">
          <div className="doc-content" dangerouslySetInnerHTML={{ __html: html }} />

          {(article.attachments || []).length > 0 && (
            <section className="no-print mt-8 rounded-lg border border-[#d6dce5] bg-[#f8fafc] p-4">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#1a1a1a]"><Paperclip size={16} className="text-[#1565c0]" /> Tài liệu đính kèm</h2>
              <ul className="mt-3 space-y-2">
                {(article.attachments || []).map((att) => (
                  <li key={att.path} className="flex items-center gap-2">
                    <a href={att.path} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 flex-1 items-center gap-2 rounded border border-[#d6dce5] bg-white px-3 py-2 text-[15px] text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline">
                      <Paperclip size={15} className="shrink-0" />
                      <span className="truncate">{att.name}</span>
                      {att.size ? <span className="shrink-0 text-xs text-[#7a8694]">{(att.size / 1024 / 1024) >= 1 ? `${(att.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(att.size / 1024))} KB`}</span> : null}
                    </a>
                    <a href={att.path} download={att.name} className="shrink-0 rounded border border-[#d6dce5] bg-white px-2.5 py-2 text-[#555] hover:bg-[#f5f7fa]" title="Tải xuống">
                      <Download size={15} />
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
