"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown, Save, X, FolderPlus, FilePlus2, Eye, EyeOff } from "lucide-react";
import { getAllCompanies, getMenu, saveMenu, getArticlesByCompany, upsertArticle, newArticle } from "@/lib/workspace/repo";
import type { Company, MenuData, MenuNode, GroupNode, ArticleNode } from "@/lib/data/types";
import { slugify, uid, nowIso } from "@/lib/utils";

function sortNodes(nodes: MenuNode[]) { return [...nodes].sort((a,b)=>a.order-b.order); }

export default function MenusAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [menu, setMenu] = useState<MenuData | null>(null);
  const [selected, setSelected] = useState<{ parentId: string | null; nodeId: string } | null>(null);
  const [modal, setModal] = useState<{ mode: "add-group"|"add-article"|"edit"; parentId: string | null; node?: MenuNode } | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => { (async () => { const cs = await getAllCompanies(); setCompanies(cs); if (cs[0]) setCompanyId(cs[0].id); })(); }, []);
  useEffect(() => { if (companyId) loadMenu(); }, [companyId]);

  const loadMenu = async () => {
    let m = await getMenu(companyId);
    if (!m) { m = { companyId, items: [{ id: `${companyId}-toc`, type: "toc", title: "Mục lục", slug: "muc-luc", order: 0 }] }; await saveMenu(m); }
    setMenu(m); setSelected(null);
  };

  const persist = async (next: MenuData) => {
    // normalize order
    const norm = (nodes: MenuNode[]): MenuNode[] => sortNodes(nodes).map((n, i) => ({ ...n, order: i, ...(n.type === 'group' ? { children: norm((n as GroupNode).children || []) } : {}) } as MenuNode));
    const cleaned = { ...next, items: norm(next.items) };
    setMenu(cleaned);
    await saveMenu(cleaned);
  };

  const findParentArray = (items: MenuNode[], parentId: string | null): MenuNode[] | null => {
    if (parentId === null) return items;
    for (const n of items) {
      if (n.type === "group") {
        const g = n as GroupNode;
        if (g.id === parentId) return g.children || [];
        const found = findParentArray(g.children || [], parentId);
        if (found) return found;
      }
    }
    return null;
  };

  const replaceParentArray = (items: MenuNode[], parentId: string | null, newArr: MenuNode[]): MenuNode[] => {
    if (parentId === null) return newArr;
    return items.map((n) => {
      if (n.type !== "group") return n;
      const g = n as GroupNode;
      if (g.id === parentId) return { ...g, children: newArr };
      return { ...g, children: replaceParentArray(g.children || [], parentId, newArr) };
    });
  };

  const openAddGroup = (parentId: string | null) => { setModal({ mode: "add-group", parentId }); setTitle(""); setSlug(""); setMsg(""); };
  const openAddArticle = (parentId: string | null) => { setModal({ mode: "add-article", parentId }); setTitle(""); setSlug(""); setMsg(""); };
  const openEdit = (parentId: string | null, node: MenuNode) => { setModal({ mode: "edit", parentId, node }); setTitle(node.title); setSlug(node.slug); setMsg(""); };

  const submitModal = async () => {
    if (!menu) return;
    const t = title.trim();
    if (!t) { setMsg("Tiêu đề không được để trống."); return; }
    const s = slugify(slug || t);
    if (!s) { setMsg("Slug không hợp lệ."); return; }
    const arr = findParentArray(menu.items, modal!.parentId);
    if (!arr) return;
    const dup = arr.find((n) => n.slug === s && n.id !== modal?.node?.id);
    if (dup) { setMsg("Slug đã tồn tại trong cùng nhóm."); return; }

    if (modal?.mode === "add-group") {
      const node: GroupNode = { id: uid("grp"), type: "group", title: t, slug: s, order: arr.length, children: [] };
      await persist({ ...menu, items: replaceParentArray(menu.items, modal.parentId, [...arr, node]) });
    } else if (modal?.mode === "add-article") {
      const article = newArticle(companyId, modal.parentId || companyId, t);
      article.slug = s;
      // ensure article slug unique within company
      const existing = await getArticlesByCompany(companyId);
      let finalSlug = s; let n = 2;
      while (existing.some((a) => a.slug === finalSlug)) { finalSlug = `${s}-${n++}`; }
      article.slug = finalSlug;
      await upsertArticle(article);
      const node: ArticleNode = { id: uid("mn"), type: "article", title: t, slug: finalSlug, order: arr.length, articleId: article.id };
      await persist({ ...menu, items: replaceParentArray(menu.items, modal.parentId, [...arr, node]) });
    } else if (modal?.mode === "edit" && modal.node) {
      const old = modal.node;
      const updatedArr = arr.map((n) => {
        if (n.id !== old.id) return n;
        if (n.type === "article") {
          return { ...n, title: t, slug: s } as ArticleNode;
        }
        return { ...n, title: t, slug: s };
      });
      // sync article title/slug when editing article node
      if (old.type === "article") {
        const arts = await getArticlesByCompany(companyId);
        const art = arts.find((a) => a.id === (old as ArticleNode).articleId);
        if (art) { art.title = t; art.slug = s; art.updatedAt = nowIso(); await upsertArticle(art); }
      }
      if (old.type === "toc") {
        // keep type toc
        const updatedArr2 = arr.map((n) => n.id === old.id ? ({ ...n, title: t, slug: s }) : n);
        await persist({ ...menu, items: replaceParentArray(menu.items, modal.parentId, updatedArr2) });
        setModal(null); return;
      }
      await persist({ ...menu, items: replaceParentArray(menu.items, modal.parentId, updatedArr) });
    }
    setModal(null);
  };

  const removeNode = async (parentId: string | null, node: MenuNode) => {
    if (!menu) return;
    if (node.type === "toc") { alert("Không thể xóa mục lục."); return; }
    const label = node.type === "group" ? "nhóm menu" : "mục bài viết";
    if (!confirm(`Xóa ${label} "${node.title}"?`)) return;
    if (node.type === "group") {
      // also delete articles under it
      const collectArticleIds = (n: MenuNode): string[] => {
        if (n.type === "article") return [(n as ArticleNode).articleId];
        if (n.type === "group") return ((n as GroupNode).children || []).flatMap(collectArticleIds);
        return [];
      };
      const ids = collectArticleIds(node);
      // delete from menu only; keep articles in DB? better delete to avoid orphan confusion
      const arts = await getArticlesByCompany(companyId);
      for (const id of ids) { const a = arts.find(x=>x.id===id); if (a) { const { deleteArticle } = await import("@/lib/workspace/repo"); await deleteArticle(id); } }
    }
    if (node.type === "article") {
      // remove menu node only, keep article record? better keep but unlink; simplest: keep article.
    }
    const arr = findParentArray(menu.items, parentId) || [];
    await persist({ ...menu, items: replaceParentArray(menu.items, parentId, arr.filter((n) => n.id !== node.id)) });
  };

  const move = async (parentId: string | null, nodeId: string, dir: -1 | 1) => {
    if (!menu) return;
    const arr = sortNodes(findParentArray(menu.items, parentId) || []);
    const idx = arr.findIndex((n) => n.id === nodeId);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= arr.length) return;
    const tmp = arr[idx]; arr[idx] = arr[j]; arr[j] = tmp;
    await persist({ ...menu, items: replaceParentArray(menu.items, parentId, arr.map((n, i) => ({ ...n, order: i }))) });
  };

  const toggleHidden = async (parentId: string | null, node: MenuNode) => {
    if (!menu) return;
    const arr = (findParentArray(menu.items, parentId) || []).map((n) => n.id === node.id ? { ...n, hidden: !n.hidden } : n);
    await persist({ ...menu, items: replaceParentArray(menu.items, parentId, arr) });
  };

  const company = companies.find((c) => c.id === companyId);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý menu</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Cấu hình menu điều hướng riêng cho từng công ty.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-[#333]">Công ty</span>
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="min-w-[260px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-[#d6dce5] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef2f6] px-4 py-3">
          <div>
            <div className="font-medium text-[#1a1a1a]">Cây menu: {company?.name || ""}</div>
            <div className="text-xs text-[#7a8694]">Thêm nhóm/bài viết, đổi thứ tự, ẩn/hiện, sửa hoặc xóa.</div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => openAddGroup(null)} className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] px-3 py-1.5 text-sm hover:bg-[#f5f7fa]"><FolderPlus size={15} /> Thêm nhóm</button>
          </div>
        </div>

        <div className="p-4">
          {!menu || menu.items.length === 0 ? (
            <div className="text-sm text-[#7a8694]">Chưa có menu.</div>
          ) : (
            <div className="space-y-1">
              {sortNodes(menu.items).map((node) => (
                <NodeRow key={node.id} node={node} parentId={null} depth={0}
                  onAddGroup={openAddGroup} onAddArticle={openAddArticle} onEdit={openEdit}
                  onDelete={removeNode} onMove={move} onToggleHidden={toggleHidden} />
              ))}
            </div>
          )}
        </div>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-lg">
            <h3 className="text-lg font-semibold text-[#1a1a1a]">
              {modal.mode === "add-group" ? "Thêm nhóm menu" : modal.mode === "add-article" ? "Thêm bài viết vào menu" : "Sửa mục menu"}
            </h3>
            {msg && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{msg}</div>}
            <div className="mt-4 space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Tiêu đề</span>
                <input value={title} onChange={(e) => { setTitle(e.target.value); if (modal.mode !== 'edit') setSlug(slugify(e.target.value)); }} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Slug</span>
                <input value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              {modal.mode === 'add-article' && <p className="text-xs text-[#7a8694]">Một bài viết nháp sẽ được tạo tự động và gắn vào menu này. Bạn có thể soạn nội dung ở trang Quản lý bài viết.</p>}
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={submitModal} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2]"><Save size={15} /> Lưu</button>
              <button onClick={() => setModal(null)} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm hover:bg-[#f5f7fa]"><X size={15} /> Hủy</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NodeRow({ node, parentId, depth, onAddGroup, onAddArticle, onEdit, onDelete, onMove, onToggleHidden }: {
  node: MenuNode; parentId: string | null; depth: number;
  onAddGroup: (p: string|null)=>void; onAddArticle: (p: string|null)=>void; onEdit: (p:string|null,n:MenuNode)=>void;
  onDelete: (p:string|null,n:MenuNode)=>void; onMove:(p:string|null,id:string,dir:-1|1)=>void; onToggleHidden:(p:string|null,n:MenuNode)=>void;
}) {
  const isGroup = node.type === "group";
  const isToc = node.type === "toc";
  return (
    <div>
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 ${node.hidden ? "border-[#eee] bg-[#fafafa] opacity-70" : "border-[#e7ebf0] bg-white"}`} style={{ marginLeft: depth * 20 }}>
        <div className="min-w-[200px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${isToc ? 'bg-[#eef4fb] text-[#1565c0]' : isGroup ? 'bg-[#f3f0fa] text-[#6a4fb6]' : 'bg-[#f5f7fa] text-[#555]'}`}>
              {isToc ? 'Mục lục' : isGroup ? 'Nhóm' : 'Bài viết'}
            </span>
            <span className="text-sm font-medium text-[#1a1a1a]">{node.title}</span>
            <span className="text-xs text-[#7a8694]">/{node.slug}</span>
            {node.hidden && <span className="text-xs text-[#999]">(ẩn)</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {isGroup && <button onClick={() => onAddGroup(node.id)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Thêm nhóm con"><FolderPlus size={15} /></button>}
          {isGroup && <button onClick={() => onAddArticle(node.id)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Thêm bài viết"><FilePlus2 size={15} /></button>}
          <button onClick={() => onMove(parentId, node.id, -1)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Lên"><ChevronUp size={15} /></button>
          <button onClick={() => onMove(parentId, node.id, 1)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Xuống"><ChevronDown size={15} /></button>
          <button onClick={() => onToggleHidden(parentId, node)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title={node.hidden ? "Hiện" : "Ẩn"}>{node.hidden ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button onClick={() => onEdit(parentId, node)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Sửa"><Pencil size={15} /></button>
          {!isToc && <button onClick={() => onDelete(parentId, node)} className="rounded p-1.5 text-[#666] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa"><Trash2 size={15} /></button>}
        </div>
      </div>
      {isGroup && (node as GroupNode).children && (node as GroupNode).children!.length > 0 && (
        <div className="mt-1 space-y-1">
          {sortNodes((node as GroupNode).children || []).map((child) => (
            <NodeRow key={child.id} node={child} parentId={node.id} depth={depth + 1}
              onAddGroup={onAddGroup} onAddArticle={onAddArticle} onEdit={onEdit}
              onDelete={onDelete} onMove={onMove} onToggleHidden={onToggleHidden} />
          ))}
        </div>
      )}
    </div>
  );
}
