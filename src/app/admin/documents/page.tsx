"use client";
import { useEffect, useState } from "react";
import { Trash2, LayoutGrid, List, Newspaper, X, FileText, Download, ExternalLink, Paperclip } from "lucide-react";
import { getAllCompanies, getMediaByCompany, getArticlesByCompany, deleteMediaById, type MediaItem } from "@/lib/workspace/repo";
import type { Company, Article } from "@/lib/data/types";
import { formatDate } from "@/lib/utils";

type ViewMode = "grid" | "list" | "content";

function formatSize(size?: number | null) {
  if (!size || size <= 0) return "-";
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}
function extOf(name: string) {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : "";
}
function fileLabel(name: string, mime?: string | null) {
  const ext = extOf(name);
  if (ext) return ext.toUpperCase();
  if (mime?.includes("pdf")) return "PDF";
  if (mime?.includes("word")) return "DOC";
  if (mime?.includes("excel") || mime?.includes("sheet")) return "XLS";
  return "FILE";
}
function isPdf(item: MediaItem) {
  return extOf(item.name) === "pdf" || (item.mime || "").toLowerCase().includes("pdf");
}
function FileBadge({ name, mime, className = "" }: { name: string; mime?: string | null; className?: string }) {
  const label = fileLabel(name, mime);
  const color =
    label === "PDF" ? "bg-[#fdecea] text-[#c62828] border-[#f5c6c2]" :
    label === "DOC" || label === "DOCX" ? "bg-[#e8f1fb] text-[#1565c0] border-[#cfe0f5]" :
    label === "XLS" || label === "XLSX" ? "bg-[#e8f5e9] text-[#2e7d32] border-[#cde7d0]" :
    "bg-[#f5f7fa] text-[#555] border-[#dce3ec]";
  return (
    <div className={`flex flex-col items-center justify-center rounded border ${color} ${className}`}>
      <FileText size={28} />
      <span className="mt-1 text-[10px] font-bold tracking-wide">{label}</span>
    </div>
  );
}

export default function DocumentsAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("grid");
  const [preview, setPreview] = useState<MediaItem | null>(null);

  const copyPath = async (path: string) => {
    try { await navigator.clipboard.writeText(path); setCopiedPath(path); setTimeout(() => setCopiedPath((p) => (p === path ? null : p)), 1500); } catch {}
  };

  useEffect(() => { (async () => { const cs = await getAllCompanies(); setCompanies(cs); if (cs[0]) setCompanyId(cs[0].id); })(); }, []);

  const load = async (cid: string) => {
    if (!cid) return;
    const [docs, arts] = await Promise.all([getMediaByCompany(cid, "attachment"), getArticlesByCompany(cid)]);
    setItems(docs); setArticles(arts);
  };
  useEffect(() => { void load(companyId); }, [companyId]);

  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreview(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  const articleTitle = (id: string) => articles.find((a) => a.id === id)?.title || id || "-";

  const handleDelete = async (item: MediaItem) => {
    if (!confirm(`Xóa tài liệu "${item.name}" khỏi máy chủ?`)) return;
    try { await deleteMediaById(item.id); if (preview?.id === item.id) setPreview(null); await load(companyId); }
    catch (e: any) { alert(e?.message || "Xóa tài liệu thất bại."); }
  };

  const viewBtn = (mode: ViewMode, label: string, Icon: any) => (
    <button type="button" onClick={() => setView(mode)} className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium ${view === mode ? "bg-[#e8f1fb] text-[#1565c0]" : "text-[#555] hover:bg-[#f0f4f8]"}`} title={label}>
      <Icon size={15} /> {label}
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý tài liệu</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Tài liệu đính kèm được lưu tập trung tại Laravel Storage (<code>/uploads/...</code>). Bấm vào tài liệu để xem chi tiết.</p>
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
          {items.map((item) => (
            <div key={item.id} className="overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
              <button type="button" onClick={() => setPreview(item)} className="flex aspect-[16/10] w-full items-center justify-center bg-[#f7f9fb] hover:bg-[#f0f6fd]" title="Bấm để xem chi tiết">
                <FileBadge name={item.name} mime={item.mime} className="h-20 w-20" />
              </button>
              <div className="p-3">
                <div className="truncate text-sm font-medium text-[#333]" title={item.name}>{item.name}</div>
                <div className="mt-1 truncate text-xs text-[#7a8694]" title={item.path}>{item.path}</div>
                <div className="mt-1 text-xs text-[#7a8694]">Bài viết: {articleTitle(item.articleId)}</div>
                <div className="mt-1 text-xs text-[#7a8694]">Kích thước: {formatSize(item.size)} · {formatDate(item.updatedAt)}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex gap-3">
                    <button type="button" onClick={() => copyPath(item.path)} className="text-xs text-[#1565c0] hover:underline">{copiedPath === item.path ? "Đã sao chép" : "Copy path"}</button>
                    <a href={item.path} download={item.name} className="text-xs text-[#1565c0] hover:underline">Tải xuống</a>
                  </div>
                  <button onClick={() => handleDelete(item)} className="rounded p-1 text-[#7a8694] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa tài liệu"><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && <EmptyState />}
        </div>
      )}

      {view === "list" && (
        <div className="mt-5 overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
          <div className="divide-y divide-[#eef2f6]">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-3 py-2 hover:bg-[#fafbfd]">
                <button type="button" onClick={() => setPreview(item)} className="flex h-10 w-14 shrink-0 items-center justify-center rounded border border-[#eef2f6] bg-[#f7f9fb] hover:bg-[#f0f6fd]" title="Bấm để xem chi tiết">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#555]"><Paperclip size={13} />{fileLabel(item.name, item.mime)}</span>
                </button>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => setPreview(item)} className="block w-full truncate text-left text-sm font-medium text-[#333] hover:text-[#1565c0]" title={item.name}>{item.name}</button>
                  <div className="truncate text-xs text-[#7a8694]" title={item.path}>{item.path}</div>
                </div>
                <div className="hidden w-[220px] shrink-0 truncate text-xs text-[#666] md:block" title={articleTitle(item.articleId)}>{articleTitle(item.articleId)}</div>
                <div className="hidden w-[90px] shrink-0 text-xs text-[#7a8694] lg:block">{formatSize(item.size)}</div>
                <div className="hidden w-[120px] shrink-0 text-xs text-[#7a8694] lg:block">{formatDate(item.updatedAt)}</div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => copyPath(item.path)} className="rounded px-2 py-1 text-xs text-[#1565c0] hover:bg-[#f0f6fd]">{copiedPath === item.path ? "Đã chép" : "Copy"}</button>
                  <a href={item.path} download={item.name} className="rounded px-2 py-1 text-xs text-[#1565c0] hover:bg-[#f0f6fd]">Tải</a>
                  <button onClick={() => handleDelete(item)} className="rounded p-1.5 text-[#7a8694] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa tài liệu"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            {items.length === 0 && <div className="p-8"><EmptyState bare /></div>}
          </div>
        </div>
      )}

      {view === "content" && (
        <div className="mt-5 space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex gap-4 rounded-lg border border-[#d6dce5] bg-white p-3">
              <button type="button" onClick={() => setPreview(item)} className="flex h-28 w-44 shrink-0 items-center justify-center rounded border border-[#eef2f6] bg-[#f7f9fb] hover:bg-[#f0f6fd]" title="Bấm để xem chi tiết">
                <FileBadge name={item.name} mime={item.mime} className="h-20 w-20" />
              </button>
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => setPreview(item)} className="block max-w-full truncate text-left text-sm font-semibold text-[#1a1a1a] hover:text-[#1565c0]" title={item.name}>{item.name}</button>
                <div className="mt-1 text-xs text-[#555]"><span className="font-medium text-[#666]">Bài viết:</span> {articleTitle(item.articleId)}</div>
                <div className="mt-1 truncate text-xs text-[#7a8694]" title={item.path}><span className="font-medium text-[#666]">Đường dẫn:</span> {item.path}</div>
                <div className="mt-1 text-xs text-[#7a8694]"><span className="font-medium text-[#666]">Kích thước:</span> {formatSize(item.size)} <span className="mx-1 text-[#ccc]">|</span> <span className="font-medium text-[#666]">Cập nhật:</span> {formatDate(item.updatedAt)}</div>
                <div className="mt-2 flex items-center gap-3">
                  <button type="button" onClick={() => copyPath(item.path)} className="text-xs text-[#1565c0] hover:underline">{copiedPath === item.path ? "Đã sao chép" : "Copy path"}</button>
                  <a href={item.path} download={item.name} className="text-xs text-[#1565c0] hover:underline">Tải xuống</a>
                  <a href={item.path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[#1565c0] hover:underline"><ExternalLink size={13} /> Mở file</a>
                  <button onClick={() => handleDelete(item)} className="inline-flex items-center gap-1 text-xs text-[#c62828] hover:underline"><Trash2 size={13} /> Xóa</button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && <EmptyState />}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(null)} role="dialog" aria-modal="true" aria-label="Xem tài liệu">
          <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b border-[#eef2f6] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[#1a1a1a]" title={preview.name}>{preview.name}</div>
                <div className="truncate text-xs text-[#7a8694]" title={preview.path}>{preview.path}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => copyPath(preview.path)} className="rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs text-[#1565c0] hover:bg-[#f5f7fa]">{copiedPath === preview.path ? "Đã sao chép" : "Copy path"}</button>
                <a href={preview.path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs text-[#1565c0] hover:bg-[#f5f7fa]"><ExternalLink size={13} /> Mở file</a>
                <a href={preview.path} download={preview.name} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs text-[#1565c0] hover:bg-[#f5f7fa]"><Download size={13} /> Tải xuống</a>
                <button type="button" onClick={() => setPreview(null)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Đóng (Esc)"><X size={18} /></button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#f7f9fb] p-4">
              {isPdf(preview) ? (
                <iframe src={preview.path} title={preview.name} className="h-[72vh] w-full rounded border border-[#d6dce5] bg-white" />
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <FileBadge name={preview.name} mime={preview.mime} className="h-28 w-28" />
                  <div className="mt-4 text-sm font-medium text-[#333]">{preview.name}</div>
                  <div className="mt-1 text-xs text-[#7a8694]">Định dạng này không xem trước trực tiếp được. Bạn có thể tải xuống hoặc mở file.</div>
                  <div className="mt-4 flex gap-2">
                    <a href={preview.path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded bg-[#1565c0] px-3 py-2 text-sm font-medium text-white hover:bg-[#1976d2] hover:no-underline"><ExternalLink size={14} /> Mở file</a>
                    <a href={preview.path} download={preview.name} className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] px-3 py-2 text-sm text-[#444] hover:bg-[#f5f7fa] hover:no-underline"><Download size={14} /> Tải xuống</a>
                  </div>
                </div>
              )}
            </div>
            <div className="border-t border-[#eef2f6] px-4 py-2 text-xs text-[#666]">
              <span className="font-medium text-[#555]">Bài viết:</span> {articleTitle(preview.articleId)}
              <span className="mx-2 text-[#ccc]">|</span>
              <span className="font-medium text-[#555]">Kích thước:</span> {formatSize(preview.size)}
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
  const inner = <div className="text-center text-sm text-[#7a8694]">Chưa có tài liệu nào cho đơn vị này. Tài liệu sẽ xuất hiện khi bạn đính kèm file trong trình soạn thảo bài viết.</div>;
  if (bare) return inner;
  return <div className="col-span-full rounded-lg border border-dashed border-[#d6dce5] bg-white p-8">{inner}</div>;
}
