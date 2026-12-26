"use client";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { getAllCompanies, getMediaByCompany, getArticlesByCompany, deleteMediaById, type MediaItem } from "@/lib/workspace/repo";
import type { Company, Article } from "@/lib/data/types";
import { formatDate } from "@/lib/utils";

export default function ImagesAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [images, setImages] = useState<MediaItem[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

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

  const articleTitle = (id: string) => articles.find((a) => a.id === id)?.title || id || "—";

  const handleDelete = async (img: MediaItem) => {
    if (!confirm(`Xóa ảnh "${img.name}" khỏi Laravel Storage?`)) return;
    try {
      await deleteMediaById(img.id);
      await load(companyId);
    } catch (e: any) {
      alert(e?.message || "Xóa ảnh thất bại.");
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý hình ảnh</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Ảnh được lưu trữ tập trung trong Laravel Storage (<code>storage/app/public/uploads/...</code>).</p>

      <div className="mt-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-[#333]">Công ty</span>
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="min-w-[260px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {images.map((img) => (
          <div key={img.id} className="overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
            <div className="aspect-[16/10] bg-[#f7f9fb]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.path} alt={img.name} className="h-full w-full object-contain" />
            </div>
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
        {images.length === 0 && (
          <div className="col-span-full rounded-lg border border-dashed border-[#d6dce5] bg-white p-8 text-center text-sm text-[#7a8694]">
            Chưa có ảnh nào cho công ty này. Ảnh sẽ xuất hiện khi bạn chèn ảnh trong trình soạn thảo bài viết.
          </div>
        )}
      </div>
    </div>
  );
}
