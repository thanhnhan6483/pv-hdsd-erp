"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Save, ArrowLeft, Eye, ImagePlus, Paperclip, Trash2 } from "lucide-react";

import { useEditor, EditorContent } from "@tiptap/react";
import {
  getAllCompanies,
  getArticle,
  upsertArticle,
  newArticle,
  getMenu,
  saveMenu,
  uploadMedia,
  deleteMediaByPath,
} from "@/lib/workspace/repo";

import type { Company, Article, MenuData, GroupNode, MenuNode, ArticleNode } from "@/lib/data/types";
import { getExtensions } from "@/lib/editor/extensions";
import { slugify, nowIso, uid } from "@/lib/utils";
import { generateHTML } from "@tiptap/html";

function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  const fromItems = Array.from(data.items || [])
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter((file): file is File => !!file);
  if (fromItems.length) return fromItems;
  return Array.from(data.files || []).filter((file) => file.type.startsWith("image/"));
}

export default function ArticleEditorPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const isNew = params.id === "new";
  const [companies, setCompanies] = useState<Company[]>([]);
  const [menus, setMenus] = useState<Record<string, MenuData>>({});
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const attFileRef = useRef<HTMLInputElement>(null);
  const [initialContent, setInitialContent] = useState<any>(null);
  const loadedForRef = useRef<string | null>(null);

  const editor = useEditor({
    extensions: getExtensions(),
    content: { type: "doc", content: [{ type: "paragraph" }] },
    immediatelyRender: false,
  });

  useEffect(() => {
    (async () => {
      setLoading(true);
      setArticle(null);
      setInitialContent(null);
      loadedForRef.current = null;
      try {
        const cs = await getAllCompanies();
        setCompanies(cs);
        const menuMap: Record<string, MenuData> = {};
        for (const c of cs) {
          const m = await getMenu(c.id);
          if (m) menuMap[c.id] = m;
        }
        setMenus(menuMap);

        if (isNew) {
          const companyId = search.get("companyId") || cs[0]?.id || "";
          const a = newArticle(companyId, "", "Bài viết mới");
          setArticle(a);
          setInitialContent(a.content);
        } else {
          const a = await getArticle(params.id);
          if (a) {
            setArticle(a);
            setInitialContent(a.content || { type: "doc", content: [{ type: "paragraph" }] });
          }
        }
      } catch (e: any) {
        setErr(e?.message || "Không tải được dữ liệu bài viết.");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, isNew]);

  useEffect(() => {
    if (!editor || !initialContent || loading || !article) return;
    const key = `${params.id}:${article.id}`;
    if (loadedForRef.current === key) return;
    editor.commands.setContent(initialContent);
    loadedForRef.current = key;
  }, [editor, initialContent, loading, article, params.id]);

  const companyId = article?.companyId;
  const groupsForCompany = useMemo(() => {
    if (!companyId) return [] as { id: string; title: string }[];
    const menu = menus[companyId];
    if (!menu) return [];
    const out: { id: string; title: string }[] = [];
    const walk = (nodes: MenuNode[], prefix: string) => {
      for (const n of nodes) {
        if (n.type === "group") {
          const label = prefix ? `${prefix} / ${n.title}` : n.title;
          out.push({ id: n.id, title: label });
          walk((n as GroupNode).children || [], label);
        }
      }
    };
    walk(menu.items, "");
    return out;
  }, [menus, companyId]);

  const update = (patch: Partial<Article>) => setArticle((prev) => (prev ? { ...prev, ...patch } : prev));

  const handleSave = async (publishState?: Article["status"]) => {
    if (!article || !editor) return;
    if (!article.title.trim()) { setErr("Tiêu đề không được để trống."); setMsg(""); return; }
    if (!article.companyId) { setErr("Vui lòng chọn công ty."); setMsg(""); return; }
    setSaving(true);
    setMsg("");
    setErr("");

    try {
      const content = editor.getJSON() as Record<string, unknown>;

      // Thu thập các ảnh còn xuất hiện trong nội dung để giữ lại; ảnh thừa sẽ được Laravel tự động dọn.
      const keepPaths = new Set<string>();
      const collectImagePaths = (node: any) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) { node.forEach(collectImagePaths); return; }
        if (node.type === "image" && typeof node.attrs?.src === "string" && node.attrs.src.startsWith("/uploads/")) {
          keepPaths.add(node.attrs.src);
        }
        if (node.content) collectImagePaths(node.content);
      };
      collectImagePaths(content);

      const next: Article = {
        ...article,
        slug: slugify(article.slug || article.title) || article.id,
        status: publishState || article.status,
        content,
        images: (article.images || []).filter((i) => keepPaths.has(i.path)),
        updatedAt: nowIso(),
        createdAt: article.createdAt || nowIso(),
      };

      const { article: saved, mediaRemoved } = await upsertArticle(next, { pruneUnusedMedia: true });

      let linkedToMenu = false;
      const menu = menus[saved.companyId] || (await getMenu(saved.companyId));
      if (menu) {
        let found = false;
        const sync = (nodes: MenuNode[]): MenuNode[] =>
          nodes.map((n) => {
            if (n.type === "article" && (n as ArticleNode).articleId === saved.id) {
              found = true;
              linkedToMenu = true;
              return {
                ...n,
                title: saved.title,
                slug: saved.slug,
                hidden: saved.status === "hidden" ? true : (n.hidden ?? false),
              };
            }
            if (n.type === "group") {
              return { ...(n as GroupNode), children: sync((n as GroupNode).children || []) };
            }
            return n;
          });

        let items = sync(menu.items);
        if (!found && saved.menuId) {
          const addTo = (nodes: MenuNode[]): boolean => {
            for (const n of nodes) {
              if (n.type === "group") {
                const g = n as GroupNode;
                if (g.id === saved.menuId) {
                  g.children = [
                    ...(g.children || []),
                    {
                      id: uid("mn"),
                      type: "article",
                      title: saved.title,
                      slug: saved.slug,
                      order: (g.children || []).length,
                      articleId: saved.id,
                      hidden: saved.status === "hidden",
                    } as ArticleNode,
                  ];
                  return true;
                }
                if (addTo(g.children || [])) return true;
              }
            }
            return false;
          };
          items = JSON.parse(JSON.stringify(items));
          linkedToMenu = addTo(items);
        }
        const newMenu = await saveMenu({ ...menu, items });
        setMenus((m) => ({ ...m, [saved.companyId]: newMenu }));
      }

      setArticle(saved);
      const base = publishState === "published" ? "Đã lưu và xuất bản lên máy chủ." : publishState === "draft" ? "Đã lưu bản nháp." : "Đã lưu.";
      const cleanedNote = mediaRemoved > 0 ? ` Đã tự động dọn ${mediaRemoved} file không còn dùng.` : "";
      const warning = !saved.menuId || !linkedToMenu ? ' Lưu ý: bài viết chưa gắn vào nhóm menu nên sẽ không hiển thị ở sidebar/public. Hãy chọn "Nhóm menu" rồi lưu lại.' : "";
      setMsg(base + cleanedNote + warning);
      if (isNew) router.replace(`/admin/articles/${saved.id}`);
    } catch (e: any) {
      setErr(e?.message || "Lưu bài viết thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const insertImageFile = async (file: File) => {
    if (!article || !editor) return;
    if (!article.companyId) { setErr("Vui lòng chọn công ty trước khi tải ảnh lên."); return; }
    setUploading(true);
    setErr("");
    try {
      const uploaded = await uploadMedia({
        file,
        companyId: article.companyId,
        articleId: article.id,
        articleSlug: article.slug || article.id,
        type: "image",
      });
      const imageMeta = { id: uploaded.id, name: uploaded.name, path: uploaded.path, size: uploaded.size ?? file.size };
      setArticle((prev) =>
        prev
          ? { ...prev, images: [...(prev.images || []).filter((i) => i.path !== uploaded.path), imageMeta] }
          : prev,
      );
      editor.chain().focus().setImage({ src: uploaded.path, alt: file.name } as any).run();
    } catch (e: any) {
      setErr(e?.message || "Tải ảnh lên thất bại.");
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const files = imageFilesFrom(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    for (const file of files) await insertImageFile(file);
    setMsg(`Đã tải lên và chèn ${files.length} ảnh từ clipboard.`);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const files = imageFilesFrom(e.dataTransfer);
    if (!files.length) return;
    e.preventDefault();
    for (const file of files) await insertImageFile(file);
    setMsg(`Đã tải lên và chèn ${files.length} ảnh kéo thả.`);
  };

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) await insertImageFile(file);
    e.target.value = "";
  };

  const insertAttachmentFile = async (file: File) => {
    if (!article) return;
    if (!article.companyId) { setErr("Vui lòng chọn công ty trước khi tải file lên."); return; }
    const ok = /\.(pdf|docx?|xlsx?|pptx?|zip)$/i.test(file.name);
    if (!ok) {
      setErr(`Định dạng không hỗ trợ: ${file.name}. Hỗ trợ PDF, Word, Excel, PowerPoint hoặc ZIP.`);
      setMsg("");
      return;
    }
    setUploading(true);
    setErr("");
    try {
      const uploaded = await uploadMedia({
        file,
        companyId: article.companyId,
        articleId: article.id,
        articleSlug: article.slug || article.id,
        type: "attachment",
      });
      const meta = {
        id: uploaded.id,
        name: uploaded.name,
        path: uploaded.path,
        size: uploaded.size ?? file.size,
        mime: uploaded.mime ?? file.type,
      };
      setArticle((prev) =>
        prev
          ? { ...prev, attachments: [...(prev.attachments || []).filter((x) => x.path !== uploaded.path), meta] }
          : prev,
      );
      setMsg(`Đã tải lên file đính kèm "${uploaded.name}". Bấm Lưu/Xuất bản để lưu vào bài viết.`);
    } catch (e: any) {
      setErr(e?.message || "Tải file đính kèm thất bại.");
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = async (path: string) => {
    if (!article) return;
    if (!confirm("Xóa file đính kèm này khỏi bài viết và máy chủ?")) return;
    try {
      await deleteMediaByPath(path);
      setArticle((prev) =>
        prev ? { ...prev, attachments: (prev.attachments || []).filter((x) => x.path !== path) } : prev,
      );
      setMsg("Đã xóa file đính kèm. Bấm Lưu/Xuất bản để cập nhật bài viết.");
    } catch (e: any) {
      setErr(e?.message || "Xóa file đính kèm thất bại.");
    }
  };

  const onPickAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) await insertAttachmentFile(file);
    e.target.value = "";
  };

  if (loading) return <div className="text-sm text-[#5f6b7a]">Đang tải...</div>;
  if (!article) return <div className="text-sm text-[#c62828]">Không tìm thấy bài viết. <Link href="/admin/articles" className="underline">Quay lại</Link></div>;

  const previewHtml = (() => {
    try {
      const raw = editor?.getJSON() as any;
      return generateHTML(raw, getExtensions() as any);
    } catch {
      return "<p>(Không thể render xem trước)</p>";
    }
  })();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/articles" className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] px-3 py-2 text-sm text-[#444] hover:bg-[#f5f7fa] hover:no-underline"><ArrowLeft size={15} /> Danh sách</Link>
          <div>
            <h1 className="text-xl font-semibold text-[#1a1a1a]">{isNew ? "Tạo bài viết mới" : "Chỉnh sửa bài viết"}</h1>
            <div className="text-xs text-[#7a8694]">{article.id}{uploading ? " · Đang tải file lên..." : ""}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setPreview((p) => !p)} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] bg-white px-3 py-2 text-sm hover:bg-[#f5f7fa]"><Eye size={15} /> {preview ? "Soạn thảo" : "Xem trước"}</button>
          <button disabled={saving || uploading} onClick={() => handleSave("draft")} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] bg-white px-3 py-2 text-sm hover:bg-[#f5f7fa] disabled:opacity-60"><Save size={15} /> Lưu nháp</button>
          <button disabled={saving || uploading} onClick={() => handleSave("published")} className="inline-flex items-center gap-2 rounded bg-[#2e7d32] px-4 py-2 text-sm font-medium text-white hover:bg-[#256628] disabled:opacity-60"><Save size={15} /> Xuất bản</button>
        </div>
      </div>

      {msg && <div className="mt-3 rounded border border-[#cde7d0] bg-[#f3fbf4] px-3 py-2 text-sm text-[#2e7d32]">{msg}</div>}
      {err && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{err}</div>}

      <div className="mt-4 grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="rounded-lg border border-[#d6dce5] bg-white">
            <div className="border-b border-[#eef2f6] px-4 py-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-[#333]">Tiêu đề bài viết <span className="text-red-600">*</span></span>
                <input value={article.title} onChange={(e) => { const v = e.target.value; update({ title: v, slug: isNew ? slugify(v) : article.slug }); }} className="w-full rounded border border-[#d6dce5] px-3 py-2 text-lg font-medium outline-none focus:border-[#1565c0]" />
              </label>
            </div>

            {!preview ? (
              <>
                <EditorToolbar editor={editor} onInsertImage={() => fileRef.current?.click()} />
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPickImage} />
                <div className="border-b border-[#eef2f6] bg-[#f8fbff] px-4 py-2 text-xs text-[#5f6b7a]">Có thể dán ảnh từ clipboard (Ctrl+V) hoặc kéo thả ảnh vào editor. Ảnh sẽ được tải thẳng lên Laravel Storage.</div>
                <div
                  className="min-h-[420px]"
                  onPasteCapture={handlePaste}
                  onDropCapture={handleDrop}
                  onDragOver={(e) => { if (Array.from(e.dataTransfer.items || []).some((i) => i.kind === "file" && i.type.startsWith("image/"))) e.preventDefault(); }}
                >
                  <EditorContent editor={editor} />
                </div>
              </>
            ) : (
              <div className="p-5">
                <div className="mb-3 rounded bg-[#f7f9fb] px-3 py-2 text-xs text-[#5f6b7a]">Chế độ xem trước (nội dung sẽ hiển thị tương tự trang public sau khi xuất bản).</div>
                <div className="doc-content" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-[#d6dce5] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#1a1a1a]">Thông tin bài viết</h2>
            <div className="mt-3 space-y-3 text-sm">
              <label className="block">
                <span className="mb-1 block font-medium">Công ty</span>
                <select value={article.companyId} onChange={(e) => update({ companyId: e.target.value, menuId: "" })} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                  <option value="">-- Chọn công ty --</option>
                  {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Nhóm menu (để hiển thị lên menu) <span className="text-red-600">*</span></span>
                <select value={article.menuId} onChange={(e) => update({ menuId: e.target.value })} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                  <option value="">-- Chọn nhóm --</option>
                  {groupsForCompany.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                </select>
                {!article.menuId && <p className="mt-1 text-xs text-[#c62828]">Chưa chọn nhóm menu: bài sẽ không hiện ở sidebar/public.</p>}
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Slug</span>
                <input value={article.slug} onChange={(e) => update({ slug: e.target.value })} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Mô tả ngắn</span>
                <textarea value={article.description} onChange={(e) => update({ description: e.target.value })} rows={3} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Trạng thái</span>
                <select value={article.status} onChange={(e) => update({ status: e.target.value as any })} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                  <option value="draft">Bản nháp</option>
                  <option value="published">Đã xuất bản</option>
                  <option value="hidden">Ẩn</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block font-medium">Thứ tự</span>
                <input type="number" value={article.order} onChange={(e) => update({ order: Number(e.target.value) })} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
            </div>
          </div>

          <div className="rounded-lg border border-[#d6dce5] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1a1a1a]">Hình ảnh trong bài</h2>
              <button onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2 py-1 text-xs hover:bg-[#f5f7fa] disabled:opacity-60"><ImagePlus size={14} /> Thêm ảnh</button>
            </div>
            <div className="mt-3 space-y-2">
              {(article.images || []).length === 0 && <div className="text-xs text-[#7a8694]">Chưa có ảnh. Ảnh chèn vào bài sẽ được lưu tại Laravel Storage <code>/uploads/...</code>.</div>}
              {(article.images || []).map((img) => (
                <div key={img.path} className="flex items-center gap-2 rounded border border-[#eef2f6] p-2">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-[#f5f7fa]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.path} alt="" className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[#333]">{img.name}</div>
                    <div className="truncate text-[11px] text-[#7a8694]">{img.path}</div>
                  </div>
                  <button onClick={() => { navigator.clipboard.writeText(img.path); }} className="text-[11px] text-[#1565c0] hover:underline">Copy</button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#d6dce5] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1a1a1a]">Tài liệu đính kèm (PDF, Word)</h2>
              <button onClick={() => attFileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2 py-1 text-xs hover:bg-[#f5f7fa] disabled:opacity-60"><Paperclip size={14} /> Thêm file</button>
            </div>
            <input ref={attFileRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip" multiple className="hidden" onChange={onPickAttachment} />
            <div className="mt-3 space-y-2">
              {(article.attachments || []).length === 0 && <div className="text-xs text-[#7a8694]">Chưa có file đính kèm. Người xem bài viết sẽ thấy mục tải xuống ở cuối bài.</div>}
              {(article.attachments || []).map((att) => (
                <div key={att.path} className="flex items-center gap-2 rounded border border-[#eef2f6] p-2">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f5f7fa] text-[#1565c0]"><Paperclip size={16} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[#333]">{att.name}</div>
                    <div className="truncate text-[11px] text-[#7a8694]">{att.path}{att.size ? ` · ${(att.size / 1024 / 1024) >= 1 ? `${(att.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(att.size / 1024))} KB`}` : ""}</div>
                  </div>
                  <a href={att.path} download={att.name} className="text-[11px] text-[#1565c0] hover:underline">Tải</a>
                  <button onClick={() => removeAttachment(att.path)} className="text-[11px] text-[#c62828] hover:underline" title="Xóa file đính kèm"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditorToolbar({ editor, onInsertImage }: { editor: any; onInsertImage: () => void }) {
  if (!editor) return null;
  const btn = (active: boolean) => `rounded px-2 py-1 text-sm ${active ? 'bg-[#e8f1fb] text-[#1565c0]' : 'text-[#444] hover:bg-[#f0f4f8]'}`;
  const setLink = () => {
    const prev = editor.getAttributes('link').href;
    const url = window.prompt('Nhập URL liên kết:', prev || 'https://');
    if (url === null) return;
    if (url === '') { editor.chain().focus().extendMarkRange('link').unsetLink().run(); return; }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };
  const addYoutube = () => {
    const url = window.prompt('Nhập URL YouTube:');
    if (url) editor.commands.setYoutubeVideo({ src: url, width: 640, height: 360 });
  };
  const addTable = () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-[#eef2f6] bg-[#fbfcfd] px-3 py-2">
      <select className="rounded border border-[#d6dce5] px-2 py-1 text-sm" defaultValue="" onChange={(e) => {
        const v = e.target.value;
        if (v === 'p') editor.chain().focus().setParagraph().run();
        if (v === 'h1') editor.chain().focus().toggleHeading({ level: 1 }).run();
        if (v === 'h2') editor.chain().focus().toggleHeading({ level: 2 }).run();
        if (v === 'h3') editor.chain().focus().toggleHeading({ level: 3 }).run();
        e.target.value = '';
      }}>
        <option value="">Kiểu đoạn</option>
        <option value="p">Đoạn văn</option>
        <option value="h1">Tiêu đề H1</option>
        <option value="h2">Tiêu đề H2</option>
        <option value="h3">Tiêu đề H3</option>
      </select>
      <select className="rounded border border-[#d6dce5] px-2 py-1 text-sm" defaultValue="" onChange={(e) => { const v = e.target.value; if (v) editor.chain().focus().setMark('textStyle', { fontSize: v }).run(); e.target.value = ''; }}>
        <option value="">Cỡ chữ</option>
        {['12px','14px','16px','18px','20px','24px','28px','32px'].map(s => <option key={s} value={s}>{s}</option>)}
      </select>
      <select className="rounded border border-[#d6dce5] px-2 py-1 text-sm" defaultValue="" onChange={(e) => { const v = e.target.value; if (v) editor.chain().focus().setMark('textStyle', { fontFamily: v }).run(); e.target.value = ''; }}>
        <option value="">Font</option>
        <option value="Arial">Arial</option>
        <option value="Times New Roman">Times New Roman</option>
        <option value="Tahoma">Tahoma</option>
        <option value="Verdana">Verdana</option>
      </select>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button className={btn(editor.isActive('bold'))} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></button>
      <button className={btn(editor.isActive('italic'))} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></button>
      <button className={btn(editor.isActive('underline'))} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></button>
      <button className={btn(editor.isActive('strike'))} onClick={() => editor.chain().focus().toggleStrike().run()}><s>S</s></button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button className={btn(editor.isActive({ textAlign: 'left' }))} onClick={() => editor.chain().focus().setTextAlign('left').run()}>Trái</button>
      <button className={btn(editor.isActive({ textAlign: 'center' }))} onClick={() => editor.chain().focus().setTextAlign('center').run()}>Giữa</button>
      <button className={btn(editor.isActive({ textAlign: 'right' }))} onClick={() => editor.chain().focus().setTextAlign('right').run()}>Phải</button>
      <button className={btn(editor.isActive({ textAlign: 'justify' }))} onClick={() => editor.chain().focus().setTextAlign('justify').run()}>Đều</button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button className={btn(editor.isActive('bulletList'))} onClick={() => editor.chain().focus().toggleBulletList().run()}>• DS</button>
      <button className={btn(editor.isActive('orderedList'))} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. DS</button>
      <button className={btn(editor.isActive('blockquote'))} onClick={() => editor.chain().focus().toggleBlockquote().run()}>Trích dẫn</button>
      <button className={btn(editor.isActive('callout'))} onClick={() => editor.chain().focus().insertContent({ type: 'callout', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Ghi chú: ' }] }] }).run()}>Callout</button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button className={btn(false)} onClick={setLink}>Link</button>
      <button className={btn(false)} onClick={onInsertImage}>Ảnh</button>
      <button className={btn(false)} onClick={addTable}>Bảng</button>
      <button className={btn(false)} onClick={() => editor.chain().focus().addColumnAfter().run()}>+Cột</button>
      <button className={btn(false)} onClick={() => editor.chain().focus().deleteColumn().run()}>-Cột</button>
      <button className={btn(false)} onClick={() => editor.chain().focus().addRowAfter().run()}>+Hàng</button>
      <button className={btn(false)} onClick={() => editor.chain().focus().deleteRow().run()}>-Hàng</button>
      <button className={btn(false)} onClick={() => editor.chain().focus().deleteTable().run()}>Xóa bảng</button>
      <button className={btn(false)} onClick={addYoutube}>YouTube</button>
      <button className={btn(false)} onClick={() => editor.chain().focus().setHorizontalRule().run()}>HR</button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <label className="inline-flex items-center gap-1 text-sm text-[#555]">Màu chữ <input type="color" onChange={(e) => editor.chain().focus().setColor(e.target.value).run()} className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0" /></label>
      <label className="inline-flex items-center gap-1 text-sm text-[#555]">Nền <input type="color" onChange={(e) => editor.chain().focus().toggleHighlight({ color: e.target.value }).run()} className="h-7 w-8 cursor-pointer border-0 bg-transparent p-0" /></label>
      <button className={btn(false)} onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>Xóa định dạng</button>
    </div>
  );
}
