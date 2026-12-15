"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, Copy } from "lucide-react";
import { getAllCompanies, getArticlesByCompany, deleteArticle, upsertArticle, getMenu, saveMenu, getImagesByArticle, putImage, syncWorkspaceToProject } from "@/lib/workspace/repo";
import type { Company, Article, MenuData } from "@/lib/data/types";
import { formatDate, nowIso, uid } from "@/lib/utils";
import type { MenuNode, ArticleNode, GroupNode } from "@/lib/data/types";

/** Thu thập tất cả group node từ menu (đệ quy). */
function collectGroups(nodes: MenuNode[]): GroupNode[] {
  const result: GroupNode[] = [];
  for (const n of nodes) {
    if (n.type === "group") {
      result.push(n as GroupNode);
      result.push(...collectGroups((n as GroupNode).children || []));
    }
  }
  return result;
}

/** Lấy tập articleId thuộc một group (đệ quy). */
function articleIdsInGroup(group: GroupNode): Set<string> {
  const ids = new Set<string>();
  for (const n of group.children || []) {
    if (n.type === "article") ids.add((n as ArticleNode).articleId);
    if (n.type === "group") articleIdsInGroup(n as GroupNode).forEach((id) => ids.add(id));
  }
  return ids;
}

export default function ArticlesAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [filter, setFilter] = useState("");
  const [groups, setGroups] = useState<GroupNode[]>([]);
  const [groupId, setGroupId] = useState("");

  useEffect(() => { (async () => { const cs = await getAllCompanies(); setCompanies(cs); if (cs[0]) setCompanyId(cs[0].id); })(); }, []);

  const load = async (cid: string) => {
    if (!cid) return;
    const [arts, menu] = await Promise.all([getArticlesByCompany(cid), getMenu(cid)]);
    setArticles(arts);
    const gs = menu ? collectGroups(menu.items) : [];
    setGroups(gs);
    setGroupId("");
  };
  useEffect(() => { void load(companyId); }, [companyId]);

  // Tập articleId thuộc group đang chọn (để lọc nhanh).
  const groupArticleIds = groupId
    ? articleIdsInGroup(groups.find((g) => g.id === groupId)!)
    : null;

  const filtered = articles.filter((a) => {
    if (groupArticleIds && !groupArticleIds.has(a.id)) return false;
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q);
  });

  const remove = async (a: Article) => {
    if (!confirm(`Xóa bài viết "${a.title}"? Ảnh của bài viết cũng sẽ bị xóa khỏi workspace và project.`)) return;
    const menu = await getMenu(companyId);
    if (menu) {
      const removeFrom = (nodes: MenuNode[]): MenuNode[] => nodes
        .filter((n) => !(n.type === 'article' && (n as ArticleNode).articleId === a.id))
        .map((n) => n.type === 'group' ? { ...(n as GroupNode), children: removeFrom((n as GroupNode).children || []) } : n);
      await saveMenu({ ...menu, items: removeFrom(menu.items) });
    }
    const info = await deleteArticle(a.id);
    try {
      await syncWorkspaceToProject({ deletedFiles: [...info.imagePaths, ...info.attachmentPaths], deletedDirs: info.imageDirs });
    } catch (e: any) {
      alert(`Đã xóa bài viết trong workspace nhưng không dọn ảnh ra project: ${e?.message || "Lỗi"}. Hãy bấm "Lưu vào project" trong Nhập / Xuất để thử lại.`);
    }
    await load(companyId);
  };

  const remapContentImages = (node: any, map: Record<string, string>): any => {
    if (!node || typeof node !== "object") return node;
    if (Array.isArray(node)) return node.map((n) => remapContentImages(n, map));
    const out = { ...node };
    if (out.type === "image" && out.attrs?.src && map[out.attrs.src]) out.attrs = { ...out.attrs, src: map[out.attrs.src] };
    if (out.content) out.content = remapContentImages(out.content, map);
    return out;
  };

  const duplicate = async (a: Article) => {
    const copy: Article = {
      ...a,
      id: uid("art"),
      title: `${a.title} (bản sao)`,
      slug: `${a.slug}-copy`,
      status: "draft",
      createdAt: nowIso(),
      updatedAt: nowIso(),
      images: [],
      content: JSON.parse(JSON.stringify(a.content || {})),
    };
    // Copy kèm cả ảnh của bài gốc để bản sao độc lập với bài gốc (xóa bài gốc không làm mất ảnh bản sao).
    const srcImages = await getImagesByArticle(a.id);
    const pathMap: Record<string, string> = {};
    const copiedImages = [];
    for (const img of srcImages) {
      const newPath = `/uploads/${copy.companyId}/${copy.slug}/${img.name}`;
      await putImage({ ...img, path: newPath, articleId: copy.id, updatedAt: nowIso() });
      pathMap[img.path] = newPath;
      const meta = (a.images || []).find((m) => m.path === img.path);
      if (meta) copiedImages.push({ ...meta, path: newPath });
    }
    copy.images = copiedImages;
    copy.content = remapContentImages(copy.content, pathMap) as Article["content"];
    await upsertArticle(copy);
    const menu = await getMenu(companyId);
    if (menu) {
      const cloned = JSON.parse(JSON.stringify(menu)) as typeof menu;
      const addToGroup = (nodes: MenuNode[]): boolean => {
        for (const n of nodes) {
          if (n.type === 'group') {
            const g = n as GroupNode;
            if (g.id === a.menuId) {
              g.children = [...(g.children || []), { id: uid('mn'), type: 'article', title: copy.title, slug: copy.slug, order: (g.children||[]).length, articleId: copy.id } as ArticleNode];
              return true;
            }
            if (addToGroup(g.children || [])) return true;
          }
        }
        return false;
      };
      if (!addToGroup(cloned.items)) {
        const first = cloned.items.find((n) => n.type === 'group') as GroupNode | undefined;
        if (first) first.children = [...(first.children||[]), { id: uid('mn'), type: 'article', title: copy.title, slug: copy.slug, order: (first.children||[]).length, articleId: copy.id } as ArticleNode];
      }
      await saveMenu(cloned);
    }
    await load(companyId);
  };

  // Map articleId → tên group để hiển thị trong bảng.
  const articleGroupMap = new Map<string, string>();
  for (const g of groups) {
    for (const id of articleIdsInGroup(g)) {
      if (!articleGroupMap.has(id)) articleGroupMap.set(id, g.title);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý bài viết</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Tạo, chỉnh sửa, xuất bản và quản lý bài viết hướng dẫn.</p>
        </div>
        <Link href={`/admin/articles/new${companyId ? `?companyId=${companyId}` : ""}`} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] hover:no-underline">
          <Plus size={16} /> Tạo bài viết
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-[#333]">Công ty</span>
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="min-w-[260px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-[#333]">Nhóm menu</span>
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className="min-w-[220px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
            <option value="">Tất cả nhóm</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-[#333]">Tìm kiếm</span>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Tìm theo tiêu đề/slug..." className="w-[260px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#f7f9fb] text-left text-[#555]">
            <tr>
              <th className="px-4 py-3 font-medium">Tiêu đề</th>
              <th className="px-4 py-3 font-medium">Nhóm menu</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Trạng thái</th>
              <th className="px-4 py-3 font-medium">Cập nhật</th>
              <th className="px-4 py-3 font-medium w-[170px]">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id} className="border-t border-[#eef2f6]">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#1a1a1a]">{a.title}</div>
                  <div className="max-w-[420px] truncate text-xs text-[#7a8694]">{a.description}</div>
                </td>
                <td className="px-4 py-3 text-[#666]">
                  {articleGroupMap.get(a.id)
                    ? <span className="inline-flex rounded bg-[#eef2f6] px-2 py-0.5 text-xs text-[#444]">{articleGroupMap.get(a.id)}</span>
                    : <span className="text-xs text-[#bbb]">—</span>}
                </td>
                <td className="px-4 py-3 text-[#666]">{a.slug}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${a.status === 'published' ? 'bg-[#e8f5e9] text-[#2e7d32]' : a.status === 'hidden' ? 'bg-[#f5f5f5] text-[#777]' : 'bg-[#fff8e1] text-[#b26a00]'}`}>
                    {a.status === 'published' ? 'Đã xuất bản' : a.status === 'hidden' ? 'Ẩn' : 'Bản nháp'}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#666]">{formatDate(a.updatedAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1.5">
                    <Link href={`/admin/articles/${a.id}`} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]" title="Sửa"><Pencil size={16} /></Link>
                    <button onClick={() => duplicate(a)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6]" title="Sao chép"><Copy size={16} /></button>
                    <button onClick={() => remove(a)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-[#7a8694]">Chưa có bài viết nào.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-[#7a8694]">Mẹo: để bài viết hiển thị ở menu public, hãy gắn bài viết vào menu tại mục Quản lý menu (hoặc tạo từ Quản lý menu).</p>
    </div>
  );
}
