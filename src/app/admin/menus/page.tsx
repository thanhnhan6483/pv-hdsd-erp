"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown, Save, X, FolderPlus, FilePlus2, Eye, EyeOff, FilePenLine, ExternalLink } from "lucide-react";
import { getAllCompanies, getMenu, saveMenu, getArticlesByCompany, upsertArticle, newArticle, deleteArticle } from "@/lib/workspace/repo";
import type { Company, MenuData, MenuNode, GroupNode, ArticleNode, Article } from "@/lib/data/types";
import { slugify, uid, nowIso } from "@/lib/utils";

function sortNodes(nodes: MenuNode[]) { return [...nodes].sort((a,b)=>a.order-b.order); }

export default function MenusAdminPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [menu, setMenu] = useState<MenuData | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [selected, setSelected] = useState<{ parentId: string | null; nodeId: string } | null>(null);
  const [modal, setModal] = useState<{ mode: "add-group"|"add-article"|"edit"; parentId: string | null; node?: MenuNode } | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [targetParentId, setTargetParentId] = useState<string>("");
  const [msg, setMsg] = useState("");

  useEffect(() => { (async () => { const cs = await getAllCompanies(); setCompanies(cs); if (cs[0]) setCompanyId(cs[0].id); })(); }, []);
  useEffect(() => { if (companyId) loadMenu(); }, [companyId]);

  const loadMenu = async () => {
    let m = await getMenu(companyId);
    if (!m) { m = { companyId, items: [{ id: `${companyId}-toc`, type: "toc", title: "Mục lục", slug: "muc-luc", order: 0 }] }; await saveMenu(m); }
    setMenu(m); setSelected(null);
    const arts = await getArticlesByCompany(companyId);
    setArticles(arts);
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

  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const openAddGroup = (parentId: string | null) => { setModal({ mode: "add-group", parentId }); setTitle(""); setSlug(""); setSlugManuallyEdited(false); setTargetParentId(parentId || ""); setMsg(""); };
  const openAddArticle = (parentId: string | null) => { setModal({ mode: "add-article", parentId }); setTitle(""); setSlug(""); setSlugManuallyEdited(false); setTargetParentId(parentId || ""); setMsg(""); };
  const openEdit = (parentId: string | null, node: MenuNode) => { setModal({ mode: "edit", parentId, node }); setTitle(node.title); setSlug(node.slug); setSlugManuallyEdited(false); setTargetParentId(parentId || ""); setMsg(""); };

  const submitModal = async () => {
    if (!menu) return;
    const t = title.trim();
    if (!t) { setMsg("Tiêu đề không được để trống."); return; }
    const s = slugify(slug || t);
    if (!s) { setMsg("Slug không hợp lệ."); return; }

    // For add-article and edit of article nodes, allow choosing/moving parent group.
    const isArticleEdit = modal?.mode === "edit" && modal.node?.type === "article";
    const isArticleModal = modal?.mode === "add-article" || isArticleEdit;
    const parentId = isArticleModal ? (targetParentId || null) : modal!.parentId;

    // Prevent moving a group into itself/its descendants.
    if (modal?.mode === "edit" && modal.node?.type === "group" && parentId) {
      // groups are not movable in this modal currently
    }

    const arr = findParentArray(menu.items, parentId);
    if (!arr) { setMsg("Không tìm thấy chuyên mục đã chọn."); return; }
    const dup = arr.find((n) => n.slug === s && n.id !== modal?.node?.id);
    if (dup) { setMsg("Slug đã tồn tại trong cùng chuyên mục."); return; }

    if (modal?.mode === "add-group") {
      const node: GroupNode = { id: uid("grp"), type: "group", title: t, slug: s, order: arr.length, children: [] };
      await persist({ ...menu, items: replaceParentArray(menu.items, parentId, [...arr, node]) });
    } else if (modal?.mode === "add-article") {
      const article = newArticle(companyId, parentId || companyId, t);
      article.slug = s;
      // ensure article slug unique within company
      const existing = await getArticlesByCompany(companyId);
      let finalSlug = s; let n = 2;
      while (existing.some((a) => a.slug === finalSlug)) { finalSlug = `${s}-${n++}`; }
      article.slug = finalSlug;
      article.menuId = parentId || "";
      await upsertArticle(article);
      const node: ArticleNode = { id: uid("mn"), type: "article", title: t, slug: finalSlug, order: arr.length, articleId: article.id };
      await persist({ ...menu, items: replaceParentArray(menu.items, parentId, [...arr, node]) });
      setArticles((prev) => [...prev, article]);
    } else if (modal?.mode === "edit" && modal.node) {
      const old = modal.node;

      // Move article node to a different parent group if changed.
      if (old.type === "article" && (modal.parentId || null) !== (parentId || null)) {
        const oldParentId = modal.parentId;
        const oldArr = (findParentArray(menu.items, oldParentId) || []).filter((n) => n.id !== old.id);
        let nextItems = replaceParentArray(menu.items, oldParentId, oldArr);
        const newArr = findParentArray(nextItems, parentId) || [];
        // re-check duplicate in target (after removal)
        const dup2 = newArr.find((n) => n.slug === s && n.id !== old.id);
        if (dup2) { setMsg("Slug đã tồn tại trong chuyên mục đích."); return; }
        const moved: ArticleNode = { ...(old as ArticleNode), title: t, slug: s, order: newArr.length };
        nextItems = replaceParentArray(nextItems, parentId, [...newArr, moved]);

        const arts = await getArticlesByCompany(companyId);
        const art = arts.find((a) => a.id === (old as ArticleNode).articleId);
        if (art) {
          art.title = t;
          art.slug = s;
          art.menuId = parentId || "";
          art.updatedAt = nowIso();
          await upsertArticle(art);
          setArticles((prev) => prev.map((x) => x.id === art.id ? { ...x, title: t, slug: s, menuId: art.menuId, updatedAt: art.updatedAt } : x));
        }
        await persist({ ...menu, items: nextItems });
        setModal(null);
        return;
      }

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
        if (art) { art.title = t; art.slug = s; art.menuId = parentId || art.menuId; art.updatedAt = nowIso(); await upsertArticle(art); setArticles((prev) => prev.map((x) => x.id === art.id ? { ...x, title: t, slug: s, menuId: art.menuId, updatedAt: art.updatedAt } : x)); }
      }
      if (old.type === "toc") {
        // keep type toc
        const updatedArr2 = arr.map((n) => n.id === old.id ? ({ ...n, title: t, slug: s }) : n);
        await persist({ ...menu, items: replaceParentArray(menu.items, parentId, updatedArr2) });
        setModal(null); return;
      }
      await persist({ ...menu, items: replaceParentArray(menu.items, parentId, updatedArr) });
    }
    setModal(null);
  };

  const removeNode = async (parentId: string | null, node: MenuNode) => {
    if (!menu) return;
    if (node.type === "toc") { alert("Không thể xóa mục lục."); return; }
    const label = node.type === "group" ? "nhóm menu (và các bài viết bên trong)" : "mục menu và bài viết tương ứng";
    if (!confirm(`Xóa ${label} "${node.title}"?`)) return;
    if (node.type === "group") {
      // also delete articles under it
      const collectArticleIds = (n: MenuNode): string[] => {
        if (n.type === "article") return [(n as ArticleNode).articleId];
        if (n.type === "group") return ((n as GroupNode).children || []).flatMap(collectArticleIds);
        return [];
      };
      const ids = collectArticleIds(node);
      for (const id of ids) {
        try { await deleteArticle(id); } catch { /* ignore missing */ }
      }
    }
    if (node.type === "article") {
      try { await deleteArticle((node as ArticleNode).articleId); } catch { /* ignore missing */ }
    }
    const arr = findParentArray(menu.items, parentId) || [];
    await persist({ ...menu, items: replaceParentArray(menu.items, parentId, arr.filter((n) => n.id !== node.id)) });
    // refresh article list
    const arts = await getArticlesByCompany(companyId);
    setArticles(arts);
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
  const articleById = useMemo(() => {
    const m = new Map<string, Article>();
    for (const a of articles) m.set(a.id, a);
    return m;
  }, [articles]);
  const groupOptions = useMemo(() => {
    if (!menu) return [] as { id: string; label: string }[];
    const out: { id: string; label: string }[] = [];
    const walk = (nodes: MenuNode[], prefix: string) => {
      for (const n of nodes) {
        if (n.type !== "group") continue;
        const label = prefix ? `${prefix} / ${n.title}` : n.title;
        out.push({ id: n.id, label });
        walk((n as GroupNode).children || [], label);
      }
    };
    walk(menu.items, "");
    return out;
  }, [menu]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý menu</h1>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm">
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="min-w-[260px] rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {company && (
            <a
              href={`/c/${company.slug || company.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-3 py-2 text-sm text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline"
              title="Xem tài liệu theo đơn vị này"
            >
              <ExternalLink size={15} /> Xem trang đơn vị
            </a>
          )}
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-[#d6dce5] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef2f6] px-4 py-3">
          <div>
            <div className="font-medium text-[#1a1a1a]">Cây menu: {company?.name || ""}</div>
            <div className="text-xs text-[#7a8694]">Thêm nhóm/bài viết, đổi thứ tự, ẩn/hiện, sửa tên hoặc mở soạn nội dung.</div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => openAddGroup(null)} className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] px-3 py-1.5 text-sm hover:bg-[#f5f7fa]"><FolderPlus size={15} /> Thêm nhóm</button>
            <button onClick={() => openAddArticle(null)} className="inline-flex items-center gap-1.5 rounded bg-[#1565c0] px-3 py-1.5 text-sm text-white hover:bg-[#1976d2]"><FilePlus2 size={15} /> Thêm bài viết</button>
          </div>
        </div>

        <div className="p-4">
          {!menu || menu.items.length === 0 ? (
            <div className="text-sm text-[#7a8694]">Chưa có menu.</div>
          ) : (
            <div className="space-y-1">
              {sortNodes(menu.items).map((node) => (
                <NodeRow key={node.id} node={node} parentId={null} parentPath="" depth={0}
                  articleById={articleById} companySlug={company?.slug || companyId}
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
              {(modal.mode === 'add-article' || (modal.mode === 'edit' && modal.node?.type === 'article')) && (
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Chuyên mục (nhóm menu)</span>
                  <select value={targetParentId} onChange={(e) => setTargetParentId(e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                    <option value="">-- Gốc (không thuộc nhóm) --</option>
                    {groupOptions.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-[#7a8694]">Chọn chuyên mục để đặt bài viết vào đúng vị trí trong cây menu.</p>
                </label>
              )}
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Tiêu đề</span>
                <input value={title} onChange={(e) => { setTitle(e.target.value); if (!slugManuallyEdited) setSlug(slugify(e.target.value)); }} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Slug</span>
                <input value={slug} onChange={(e) => { setSlug(e.target.value); setSlugManuallyEdited(true); }} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              {modal.mode === 'add-article' && <p className="text-xs text-[#7a8694]">Một bài viết nháp sẽ được tạo tự động và gắn vào chuyên mục đã chọn. Sau khi lưu, bấm <b>Soạn nội dung</b> để viết bài.</p>}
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

function NodeRow({ node, parentId, parentPath, depth, articleById, companySlug, onAddGroup, onAddArticle, onEdit, onDelete, onMove, onToggleHidden }: {
  node: MenuNode; parentId: string | null; parentPath: string; depth: number;
  articleById: Map<string, Article>; companySlug: string;
  onAddGroup: (p: string|null)=>void; onAddArticle: (p: string|null)=>void; onEdit: (p:string|null,n:MenuNode)=>void;
  onDelete: (p:string|null,n:MenuNode)=>void; onMove:(p:string|null,id:string,dir:-1|1)=>void; onToggleHidden:(p:string|null,n:MenuNode)=>void;
}) {
  const isGroup = node.type === "group";
  const isToc = node.type === "toc";
  const article = node.type === "article" ? articleById.get((node as ArticleNode).articleId) : null;
  const statusLabel = article?.status === "published" ? "Đã xuất bản" : article?.status === "hidden" ? "Ẩn" : "Bản nháp";
  const statusClass = article?.status === "published" ? "bg-[#e8f5e9] text-[#2e7d32]" : article?.status === "hidden" ? "bg-[#f5f5f5] text-[#777]" : "bg-[#fff8e1] text-[#b26a00]";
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
            {node.type === "article" && (
              <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ${statusClass}`}>{statusLabel}</span>
            )}
            {node.hidden && <span className="text-xs text-[#999]">(Ẩn khỏi menu)</span>}
          </div>

        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {isGroup && <button onClick={() => onAddGroup(node.id)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Thêm nhóm con"><FolderPlus size={15} /></button>}
          {isGroup && <button onClick={() => onAddArticle(node.id)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Thêm bài viết"><FilePlus2 size={15} /></button>}
          {node.type === "article" && article && (
            <Link href={`/admin/articles/${article.id}`} className="inline-flex items-center gap-1 rounded bg-[#e8f1fb] px-2 py-1 text-xs font-medium text-[#1565c0] hover:bg-[#d9e9f8] hover:no-underline" title="Soạn nội dung">
              <FilePenLine size={14} /> Soạn nội dung
            </Link>
          )}
          {node.type === "article" && article?.status === "published" && (
            <Link href={`/c/${companySlug}${parentPath}/${node.slug}`} target="_blank" className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8] hover:text-[#1565c0]" title="Xem trang public"><ExternalLink size={15} /></Link>
          )}
          <button onClick={() => onMove(parentId, node.id, -1)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Lên"><ChevronUp size={15} /></button>
          <button onClick={() => onMove(parentId, node.id, 1)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Xuống"><ChevronDown size={15} /></button>
          <button onClick={() => onToggleHidden(parentId, node)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title={node.hidden ? "Hiện" : "Ẩn"}>{node.hidden ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button onClick={() => onEdit(parentId, node)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Sửa tên/slug"><Pencil size={15} /></button>
          {!isToc && <button onClick={() => onDelete(parentId, node)} className="rounded p-1.5 text-[#666] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa"><Trash2 size={15} /></button>}
        </div>
      </div>
      {isGroup && (node as GroupNode).children && (node as GroupNode).children!.length > 0 && (
        <div className="mt-1 space-y-1">
          {sortNodes((node as GroupNode).children || []).map((child) => (
            <NodeRow key={child.id} node={child} parentId={node.id} parentPath={`${parentPath}/${node.slug}`} depth={depth + 1}
              articleById={articleById} companySlug={companySlug}
              onAddGroup={onAddGroup} onAddArticle={onAddArticle} onEdit={onEdit}
              onDelete={onDelete} onMove={onMove} onToggleHidden={onToggleHidden} />
          ))}
        </div>
      )}
    </div>
  );
}
