"use client";
import { useEffect, useState } from "react";
import { Trash2, LayoutGrid, List, Newspaper, X } from "lucide-react";
import { getAllCompanies, getMediaByCompany, getArticlesByCompany, deleteMediaById, type MediaItem } from "@/lib/workspace/repo";
import type { Company, Article } from "@/lib/data/types";
import { formatDate } from "@/lib/utils";

type ViewMode = "grid" | "list" | "content";

export default function ImagesAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [images, setImages] = useState<MediaItem[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("grid");
  const [preview, setPreview] = useState<MediaItem | null>(null);

  const copyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath((prev) => (prev === path ? null : prev)), 1500);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    (async () => {
      const cs = await getAllCompanies();
      setCompanies(cs);
      if (cs[0]) setCompanyId(cs[0].id);
    })();
  }, []);

  const load = async (cid: string) => {
    if (!cid) return;
    const [imgs, arts] = await Promise.all([
      getMediaByCompany(cid, "image"),
      getArticlesByCompany(cid),
    ]);
    setImages(imgs);
    setArticles(arts);
  };

  useEffect(() => { void load(companyId); }, [companyId]);

  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreview(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  const articleTitle = (id: string) => articles.find((a) => a.id === id)?.title || id || "-";

  const handleDelete = async (img: MediaItem) => {
    if (!confirm(`Xóa ảnh "${img.name}" khỏi máy chủ?`)) return;
    try {
      await deleteMediaById(img.id);
      if (preview?.id === img.id) setPreview(null);
      await load(companyId);
    } catch (e: any) {
      alert(e?.message || "Xóa ảnh thất bại.");
    }
  };

  const viewBtn = (mode: ViewMode, label: string, Icon: any) => (
    <button
      type="button"
      onClick={() => setView(mode)}
      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium ${view === mode ? "bg-[#e8f1fb] text-[#1565c0]" : "text-[#555] hover:bg-[#f0f4f8]"}`}
      title={label}
    >
      <Icon size={15} /> {label}
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý hình ảnh</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Ảnh được lưu tập trung tại Laravel Storage (<code>/uploads/...</code>). Bấm vào ảnh để xem lớn.</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1 rounded border border-[#d6dce5] bg-white p-1">
            {viewBtn("grid", "Lưới", LayoutGrid)}
            {viewBtn("list", "Danh sách", List)}
            {viewBtn("content", "Dạng bài viết", Newspaper)}
          </div>
          <label className="text-sm">
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="min-w-[260px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      {view === "grid" && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((img) => (
            <div key={img.id} className="overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
              <button type="button" onClick={() => setPreview(img)} className="block aspect-[16/10] w-full bg-[#f7f9fb] cursor-zoom-in" title="Bấm để xem lớn">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.path} alt={img.name} className="h-full w-full object-contain" />
              </button>
              <div className="p-3">
                <div className="truncate text-sm font-medium text-[#333]" title={img.name}>{img.name}</div>
                <div className="mt-1 truncate text-xs text-[#7a8694]" title={img.path}>{img.path}</div>
                <div className="mt-1 text-xs text-[#7a8694]">Bài viết: {articleTitle(img.articleId)}</div>
                <div className="mt-1 text-xs text-[#7a8694]">Cập nhật: {formatDate(img.updatedAt)}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex gap-3">
                    <button type="button" onClick={() => copyPath(img.path)} className="text-xs text-[#1565c0] hover:underline">
                      {copiedPath === img.path ? "Đã sao chép" : "Copy path"}
                    </button>
                    <a href={img.path} download={img.name} className="text-xs text-[#1565c0] hover:underline">Tải xuống</a>
                  </div>
                  <button onClick={() => handleDelete(img)} className="rounded p-1 text-[#7a8694] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa ảnh">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {images.length === 0 && <EmptyState />}
        </div>
      )}

      {view === "list" && (
        <div className="mt-5 overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
          <div className="divide-y divide-[#eef2f6]">
            {images.map((img) => (
              <div key={img.id} className="flex items-center gap-3 px-3 py-2 hover:bg-[#fafbfd]">
                <button type="button" onClick={() => setPreview(img)} className="h-10 w-14 shrink-0 overflow-hidden rounded border border-[#eef2f6] bg-[#f7f9fb] cursor-zoom-in" title="Bấm để xem lớn">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.path} alt={img.name} className="h-full w-full object-contain" />
                </button>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => setPreview(img)} className="block w-full truncate text-left text-sm font-medium text-[#333] hover:text-[#1565c0]" title={img.name}>{img.name}</button>
                  <div className="truncate text-xs text-[#7a8694]" title={img.path}>{img.path}</div>
                </div>
                <div className="hidden w-[220px] shrink-0 truncate text-xs text-[#666] md:block" title={articleTitle(img.articleId)}>{articleTitle(img.articleId)}</div>
                <div className="hidden w-[120px] shrink-0 text-xs text-[#7a8694] lg:block">{formatDate(img.updatedAt)}</div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => copyPath(img.path)} className="rounded px-2 py-1 text-xs text-[#1565c0] hover:bg-[#f0f6fd]">{copiedPath === img.path ? "Đã chép" : "Copy"}</button>
                  <a href={img.path} download={img.name} className="rounded px-2 py-1 text-xs text-[#1565c0] hover:bg-[#f0f6fd]">Tải</a>
                  <button onClick={() => handleDelete(img)} className="rounded p-1.5 text-[#7a8694] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa ảnh"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            {images.length === 0 && <div className="p-8"><EmptyState bare /></div>}
          </div>
        </div>
      )}

      {view === "content" && (
        <div className="mt-5 space-y-3">
          {images.map((img) => (
            <div key={img.id} className="flex gap-4 rounded-lg border border-[#d6dce5] bg-white p-3">
              <button type="button" onClick={() => setPreview(img)} className="h-28 w-44 shrink-0 overflow-hidden rounded border border-[#eef2f6] bg-[#f7f9fb] cursor-zoom-in" title="Bấm để xem lớn">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.path} alt={img.name} className="h-full w-full object-contain" />
              </button>
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => setPreview(img)} className="block max-w-full truncate text-left text-sm font-semibold text-[#1a1a1a] hover:text-[#1565c0]" title={img.name}>{img.name}</button>
                <div className="mt-1 text-xs text-[#555]"><span className="font-medium text-[#666]">Bài viết:</span> {articleTitle(img.articleId)}</div>
                <div className="mt-1 truncate text-xs text-[#7a8694]" title={img.path}><span className="font-medium text-[#666]">Đường dẫn:</span> {img.path}</div>
                <div className="mt-1 text-xs text-[#7a8694]"><span className="font-medium text-[#666]">Cập nhật:</span> {formatDate(img.updatedAt)}</div>
                <div className="mt-2 flex items-center gap-3">
                  <button type="button" onClick={() => copyPath(img.path)} className="text-xs text-[#1565c0] hover:underline">
                    {copiedPath === img.path ? "Đã sao chép" : "Copy path"}
                  </button>
                  <a href={img.path} download={img.name} className="text-xs text-[#1565c0] hover:underline">Tải xuống</a>
                  <button onClick={() => handleDelete(img)} className="inline-flex items-center gap-1 text-xs text-[#c62828] hover:underline">
                    <Trash2 size={13} /> Xóa
                  </button>
                </div>
              </div>
            </div>
          ))}
          {images.length === 0 && <EmptyState />}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(null)} role="dialog" aria-modal="true" aria-label="Xem ảnh">
          <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b border-[#eef2f6] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#1a1a1a]" title={preview.name}>{preview.name}</div>
                <div className="truncate text-xs text-[#7a8694]" title={preview.path}>{preview.path}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => copyPath(preview.path)} className="rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs text-[#1565c0] hover:bg-[#f5f7fa]">{copiedPath === preview.path ? "Đã sao chép" : "Copy path"}</button>
                <a href={preview.path} download={preview.name} className="rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs text-[#1565c0] hover:bg-[#f5f7fa]">Tải xuống</a>
                <button type="button" onClick={() => setPreview(null)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Đóng (Esc)">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#f7f9fb] p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.path} alt={preview.name} className="max-h-[72vh] w-auto max-w-full object-contain" />
            </div>
            <div className="border-t border-[#eef2f6] px-4 py-2 text-xs text-[#666]">
              <span className="font-medium text-[#555]">Bài viết:</span> {articleTitle(preview.articleId)}
              <span className="mx-2 text-[#ccc]">|</span>
              <span className="font-medium text-[#555]">Cập nhật:</span> {formatDate(preview.updatedAt)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ bare }: { bare?: boolean }) {
  const inner = (
    <div className="text-center text-sm text-[#7a8694]">
      Chưa có ảnh nào cho đơn vị này. Ảnh sẽ xuất hiện khi bạn chèn ảnh trong trình soạn thảo bài viết.
    </div>
  );
  if (bare) return inner;
  return <div className="col-span-full rounded-lg border border-dashed border-[#d6dce5] bg-white p-8">{inner}</div>;
}
