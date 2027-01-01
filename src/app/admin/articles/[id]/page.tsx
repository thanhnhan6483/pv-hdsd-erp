"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Save, ArrowLeft, Eye, EyeOff, ImagePlus, Paperclip, Trash2, RotateCcw, ExternalLink } from "lucide-react";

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
  getSettings,
} from "@/lib/workspace/repo";

import type { Company, Article, MenuData, GroupNode, MenuNode, ArticleNode } from "@/lib/data/types";
import { getExtensions } from "@/lib/editor/extensions";
import { DEFAULT_TIPTAP_DOC, sanitizeTiptapContent } from "@/lib/editor/sanitize";
import { slugify, nowIso, uid } from "@/lib/utils";
import { generateHTML } from "@tiptap/html";
import { flattenArticles } from "@/lib/data/menu-utils";

interface LocalDraftBackup {
  article: Article;
  savedAt: string;
}

const DRAFT_PREFIX = "hdsd_article_draft_v1:";

function draftKeyFor(id: string): string {
  return `${DRAFT_PREFIX}${id}`;
}

function readLocalDraft(id: string): LocalDraftBackup | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(draftKeyFor(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalDraftBackup;
    if (!parsed?.article || !parsed?.savedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalDraft(id: string, article: Article): void {
  if (typeof window === "undefined") return;
  try {
    const payload: LocalDraftBackup = { article, savedAt: nowIso() };
    window.localStorage.setItem(draftKeyFor(id), JSON.stringify(payload));
  } catch {
    // Ignore quota/storage errors
  }
}

function clearLocalDraft(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(draftKeyFor(id));
  } catch {
    // Ignore storage errors
  }
}

function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  const fromItems = Array.from(data.items || [])
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter((file): file is File => !!file);
  if (fromItems.length) return fromItems;
  return Array.from(data.files || []).filter((file) => file.type.startsWith("image/"));
}

function removeArticleFromMenu(nodes: MenuNode[], articleId: string): { items: MenuNode[]; removed: ArticleNode | null } {
  let removed: ArticleNode | null = null;
  const walk = (list: MenuNode[]): MenuNode[] => {
    const out: MenuNode[] = [];
    for (const n of list) {
      if (n.type === "article" && (n as ArticleNode).articleId === articleId) {
        removed = n as ArticleNode;
        continue;
      }
      if (n.type === "group") {
        out.push({ ...(n as GroupNode), children: walk((n as GroupNode).children || []) });
        continue;
      }
      out.push(n);
    }
    return out;
  };
  return { items: walk(nodes), removed };
}

function findArticleParentGroupId(nodes: MenuNode[], articleId: string, parentGroupId = ""): string | null {
  for (const n of nodes) {
    if (n.type === "article" && (n as ArticleNode).articleId === articleId) {
      return parentGroupId;
    }
    if (n.type === "group") {
      const found = findArticleParentGroupId((n as GroupNode).children || [], articleId, n.id);
      if (found !== null) return found;
    }
  }
  return null;
}

function addArticleToMenuGroup(nodes: MenuNode[], targetGroupId: string, nodeToAdd: ArticleNode): { items: MenuNode[]; added: boolean } {
  let added = false;
  const walk = (list: MenuNode[]): MenuNode[] =>
    list.map((n) => {
      if (n.type !== "group") return n;
      const g = n as GroupNode;
      if (g.id === targetGroupId) {
        added = true;
        const children = g.children || [];
        return {
          ...g,
          children: [...children, { ...nodeToAdd, order: children.length }],
        };
      }
      return { ...g, children: walk(g.children || []) };
    });
  return { items: walk(nodes), added };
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
  const [maxUploadMb, setMaxUploadMb] = useState(30);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [editorReady, setEditorReady] = useState(false);
  const [contentLoadError, setContentLoadError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<LocalDraftBackup | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const attFileRef = useRef<HTMLInputElement>(null);
  const [initialContent, setInitialContent] = useState<Record<string, unknown> | null>(null);
  const loadedForRef = useRef<string | null>(null);
  const justSavedIdRef = useRef<string | null>(null);
  const originalCompanyIdRef = useRef<string>("");
  const editorReadyRef = useRef(false);

  const editor = useEditor({
    extensions: getExtensions(),
    content: DEFAULT_TIPTAP_DOC,
    immediatelyRender: false,
    onUpdate: () => {
      if (editorReadyRef.current) {
        setDirty(true);
      }
    },
  });

  useEffect(() => {
    getSettings().then((s) => setMaxUploadMb(s.maxUploadMb)).catch(() => {});
  }, []);

  useEffect(() => {
    editorReadyRef.current = editorReady;
  }, [editorReady]);

  useEffect(() => {
    // Skip full reload immediately after transitioning /admin/articles/new -> /admin/articles/<savedId>
    if (!isNew && justSavedIdRef.current === params.id) {
      justSavedIdRef.current = null;
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setArticle(null);
      setInitialContent(null);
      setEditorReady(false);
      setContentLoadError("");
      setDirty(false);
      setPendingBackup(null);
      loadedForRef.current = null;

      try {
        const cs = await getAllCompanies();
        if (cancelled) return;
        setCompanies(cs);

        const menuEntries = await Promise.all(
          cs.map(async (c) => [c.id, await getMenu(c.id)] as const),
        );
        if (cancelled) return;
        const menuMap: Record<string, MenuData> = {};
        for (const [cid, m] of menuEntries) {
          if (m) menuMap[cid] = m;
        }
        setMenus(menuMap);

        if (isNew) {
          const companyId = search.get("companyId") || cs[0]?.id || "";
          const a = newArticle(companyId, "", "Bài viết mới");
          originalCompanyIdRef.current = companyId;
          setArticle(a);
          setInitialContent(sanitizeTiptapContent(a.content));

          const backup = readLocalDraft("new");
          if (backup && backup.article.title && backup.article.title !== "Bài viết mới") {
            setPendingBackup(backup);
          }
        } else {
          const a = await getArticle(params.id);
          if (cancelled) return;
          if (a) {
            originalCompanyIdRef.current = a.companyId;
            setArticle(a);
            setInitialContent(sanitizeTiptapContent(a.content));

            const backup = readLocalDraft(a.id);
            if (backup && backup.savedAt && (!a.updatedAt || new Date(backup.savedAt).getTime() > new Date(a.updatedAt).getTime())) {
              setPendingBackup(backup);
            }
          }
        }
      } catch (e: any) {
        if (!cancelled) {
          setErr(e?.message || "Không tải được dữ liệu bài viết.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, isNew]);

  useEffect(() => {
    if (!editor || !initialContent || loading || !article) return;
    const key = `${params.id}:${article.id}`;
    if (loadedForRef.current === key) return;
    try {
      const safe = sanitizeTiptapContent(initialContent);
      editor.commands.setContent(safe, { emitUpdate: false });
      loadedForRef.current = key;
      setContentLoadError("");
      setEditorReady(true);
    } catch (e: any) {
      console.error("Failed to load article content into Tiptap editor:", e);
      setContentLoadError(
        "Không thể nạp nội dung bài viết vào trình soạn thảo do dữ liệu JSON không hợp lệ. Đã tạm khóa nút Lưu/Xuất bản để tránh ghi đè mất bài.",
      );
      setEditorReady(false);
    }
  }, [editor, initialContent, loading, article, params.id]);

  // Debounced auto-backup to localStorage while user is editing
  useEffect(() => {
    if (!dirty || !article || !editor || !editorReady || contentLoadError) return;
    const timer = window.setTimeout(() => {
      try {
        const snapshot: Article = {
          ...article,
          content: sanitizeTiptapContent(editor.getJSON()),
        };
        writeLocalDraft(isNew ? "new" : article.id, snapshot);
      } catch {
        // Ignore serialization errors
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [dirty, article, editor, editorReady, contentLoadError, isNew]);

  // Warn before accidentally closing/reloading tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty || saving) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, saving]);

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

  const update = useCallback((patch: Partial<Article>) => {
    setArticle((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  }, []);

  const restoreLocalBackup = () => {
    if (!pendingBackup || !editor) return;
    try {
      const restored = pendingBackup.article;
      const safe = sanitizeTiptapContent(restored.content);
      setArticle((prev) => (prev ? { ...prev, ...restored, id: prev.id } : restored));
      editor.commands.setContent(safe, { emitUpdate: false });
      setEditorReady(true);
      setContentLoadError("");
      setDirty(true);
      setPendingBackup(null);
      setMsg("Đã khôi phục bản nháp lưu cục bộ. Hãy kiểm tra lại rồi bấm Lưu nháp hoặc Xuất bản.");
    } catch (e: any) {
      setErr(e?.message || "Không thể khôi phục bản nháp cục bộ.");
    }
  };

  const dismissLocalBackup = () => {
    if (article) clearLocalDraft(isNew ? "new" : article.id);
    setPendingBackup(null);
  };

  const handleSave = async (publishState?: Article["status"]) => {
    if (!article || !editor) return;
    if (!editorReady || contentLoadError) {
      setErr("Trình soạn thảo chưa sẵn sàng hoặc nạp nội dung bị lỗi. Không thể lưu để tránh mất dữ liệu.");
      return;
    }
    if (!article.title.trim()) {
      setErr("Tiêu đề không được để trống.");
      setMsg("");
      return;
    }
    if (!article.companyId) {
      setErr("Vui lòng chọn đơn vị.");
      setMsg("");
      return;
    }

    setSaving(true);
    setMsg("");
    setErr("");

    try {
      const content = sanitizeTiptapContent(editor.getJSON());

      // Thu thập các ảnh còn xuất hiện trong nội dung để giữ lại; ảnh thừa sẽ được dọn khỏi kho cục bộ.
      const keepPaths = new Set<string>();
      const collectImagePaths = (node: any) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          node.forEach(collectImagePaths);
          return;
        }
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

      // Always write a local safety snapshot BEFORE sending request (protects against 401 redirect or network failure)
      writeLocalDraft(isNew ? "new" : next.id, next);

      const { article: saved, mediaRemoved } = await upsertArticle(next, { pruneUnusedMedia: true });

      // If company changed, clean up old menu entry on previous company
      if (originalCompanyIdRef.current && originalCompanyIdRef.current !== saved.companyId) {
        const oldMenu = await getMenu(originalCompanyIdRef.current);
        if (oldMenu) {
          const { items: cleanedOld, removed } = removeArticleFromMenu(oldMenu.items, saved.id);
          if (removed) {
            const updatedOld = await saveMenu({ ...oldMenu, items: cleanedOld });
            setMenus((m) => ({ ...m, [originalCompanyIdRef.current]: updatedOld }));
          }
        }
      }

      // Always fetch the latest menu from server before updating to avoid stale-state overwrite across tabs
      let linkedToMenu = false;
      const latestMenu = (await getMenu(saved.companyId)) || menus[saved.companyId];
      if (latestMenu) {
        const currentParentGroupId = findArticleParentGroupId(latestMenu.items, saved.id);
        const shouldHideNode = saved.status === "hidden";

        let nextItems: MenuNode[] = latestMenu.items;

        if (currentParentGroupId !== null && (!saved.menuId || currentParentGroupId === saved.menuId)) {
          // Stay in same group: update title, slug, hidden state in place
          const syncInPlace = (nodes: MenuNode[]): MenuNode[] =>
            nodes.map((n) => {
              if (n.type === "article" && (n as ArticleNode).articleId === saved.id) {
                linkedToMenu = true;
                return {
                  ...n,
                  title: saved.title,
                  slug: saved.slug,
                  hidden: shouldHideNode,
                };
              }
              if (n.type === "group") {
                return { ...(n as GroupNode), children: syncInPlace((n as GroupNode).children || []) };
              }
              return n;
            });
          nextItems = syncInPlace(latestMenu.items);
        } else if (saved.menuId) {
          // Either newly attached to a group OR moved to a different group
          const { items: withoutExisting, removed } = removeArticleFromMenu(latestMenu.items, saved.id);
          const nodeToInsert: ArticleNode = {
            id: removed?.id || uid("mn"),
            type: "article",
            title: saved.title,
            slug: saved.slug,
            order: 0,
            articleId: saved.id,
            hidden: shouldHideNode,
          };
          const { items: withInserted, added } = addArticleToMenuGroup(withoutExisting, saved.menuId, nodeToInsert);
          if (added) {
            nextItems = withInserted;
            linkedToMenu = true;
          } else if (removed) {
            // Target group no longer exists; keep original menu untouched rather than dropping node
            linkedToMenu = false;
          }
        }

        const newMenu = await saveMenu({ ...latestMenu, items: nextItems });
        setMenus((m) => ({ ...m, [saved.companyId]: newMenu }));
      }

      originalCompanyIdRef.current = saved.companyId;
      clearLocalDraft("new");
      clearLocalDraft(saved.id);
      setPendingBackup(null);
      setDirty(false);
      setArticle(saved);

      const base =
        publishState === "published"
          ? "Đã lưu và xuất bản lên máy chủ."
          : publishState === "hidden"
            ? "Đã lưu và ẩn bài viết khỏi trang công khai."
            : publishState === "draft"
              ? "Đã lưu bản nháp."
              : "Đã lưu.";
      const cleanedNote = mediaRemoved > 0 ? ` Đã tự động dọn ${mediaRemoved} file không còn dùng.` : "";
      const warning =
        !saved.menuId || !linkedToMenu
          ? ' Lưu ý: bài viết chưa gắn vào nhóm menu nên sẽ không hiển thị ở sidebar/public. Hãy chọn "Nhóm menu" rồi lưu lại.'
          : "";
      setMsg(base + cleanedNote + warning);

      if (isNew) {
        justSavedIdRef.current = saved.id;
        loadedForRef.current = `${saved.id}:${saved.id}`;
        router.replace(`/admin/articles/${saved.id}`);
      }
    } catch (e: any) {
      setErr((e?.message || "Lưu bài viết thất bại.") + " (Nội dung đã được sao lưu tạm trên trình duyệt.)");
    } finally {
      setSaving(false);
    }
  };

  const insertImageFile = async (file: File) => {
    if (!article || !editor) return;
    if (!article.companyId) {
      setErr("Vui lòng chọn đơn vị trước khi tải ảnh lên.");
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setErr(`File "${file.name}" vượt quá dung lượng tối đa ${maxUploadMb} MB.`);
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
        type: "image",
      });
      const imageMeta = { id: uploaded.id, name: uploaded.name, path: uploaded.path, size: uploaded.size ?? file.size };
      setArticle((prev) =>
        prev
          ? { ...prev, images: [...(prev.images || []).filter((i) => i.path !== uploaded.path), imageMeta] }
          : prev,
      );
      editor.chain().focus().setImage({ src: uploaded.path, alt: file.name } as any).run();
      setDirty(true);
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
    if (!article.companyId) {
      setErr("Vui lòng chọn đơn vị trước khi tải file lên.");
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setErr(`File "${file.name}" vượt quá dung lượng tối đa ${maxUploadMb} MB.`);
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
      setDirty(true);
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
      setDirty(true);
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
  if (!article) {
    return (
      <div className="text-sm text-[#c62828]">
        Không tìm thấy bài viết. <Link href="/admin/articles" className="underline">Quay lại</Link>
      </div>
    );
  }

  const saveDisabled = saving || uploading || !editorReady || !!contentLoadError;

  const handlePreview = () => {
    if (!article) return;
    const company = companies.find((c) => c.id === article.companyId);
    const companySlug = company?.slug || article.companyId;
    const menu = menus[article.companyId];
    if (!menu) {
      window.open(`/c/${companySlug}`, "_blank", "noopener,noreferrer");
      return;
    }
    const flat = flattenArticles(menu, companySlug);
    const ref = flat.find((f) => f.articleId === article.id);
    if (ref?.path) {
      window.open(ref.path, "_blank", "noopener,noreferrer");
      return;
    }
    // Fallback: build from slug (works for root-level article menus)
    if (article.slug) {
      window.open(`/c/${companySlug}/${article.slug}`, "_blank", "noopener,noreferrer");
      return;
    }
    window.open(`/c/${companySlug}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/articles" className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] px-3 py-2 text-sm text-[#444] hover:bg-[#f5f7fa] hover:no-underline">
            <ArrowLeft size={15} /> Danh sách
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-[#1a1a1a]">{isNew ? "Tạo bài viết mới" : "Chỉnh sửa bài viết"}</h1>
            <div className="text-xs text-[#7a8694]">
              {article.id}
              {uploading ? " · Đang tải file lên..." : ""}
              {dirty ? " · Có thay đổi chưa lưu" : ""}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handlePreview} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] bg-white px-3 py-2 text-sm hover:bg-[#f5f7fa]">
            <ExternalLink size={15} /> Xem trước
          </button>

          <button
            type="button"
            disabled={saveDisabled}
            onClick={() => handleSave(article.status === "hidden" ? "published" : "hidden")}
            className={`inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-60 ${article.status === "hidden" ? "border-[#b0bac5] bg-[#eef2f6] font-medium text-[#333]" : "border-[#d6dce5] bg-white text-[#555] hover:bg-[#f5f7fa]"}`}
          >
            {article.status === "hidden" ? <Eye size={15} /> : <EyeOff size={15} />}
            {saving ? "Đang lưu..." : article.status === "hidden" ? "Hiển thị bài viết" : "Ẩn bài viết"}
          </button>

          <button type="button" disabled={saveDisabled} onClick={() => handleSave("published")} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
            <Save size={15} /> {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </div>

      {pendingBackup && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded border border-[#f5d08a] bg-[#fffaf0] px-3 py-2.5 text-sm text-[#8a5300]">
          <div>
            Phát hiện bản nháp lưu cục bộ trên trình duyệt lúc{" "}
            <b>{new Date(pendingBackup.savedAt).toLocaleString("vi-VN")}</b> chưa được lưu lên máy chủ.
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={restoreLocalBackup} className="inline-flex items-center gap-1 rounded bg-[#b26a00] px-3 py-1 text-xs font-medium text-white hover:bg-[#945800]">
              <RotateCcw size={13} /> Khôi phục
            </button>
            <button type="button" onClick={dismissLocalBackup} className="rounded border border-[#e6c486] bg-white px-2.5 py-1 text-xs text-[#7a5200] hover:bg-[#fdf3de]">
              Bỏ qua
            </button>
          </div>
        </div>
      )}

      {contentLoadError && (
        <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">
          {contentLoadError}
        </div>
      )}
      {msg && <div className="mt-3 rounded border border-[#cde7d0] bg-[#f3fbf4] px-3 py-2 text-sm text-[#2e7d32]">{msg}</div>}
      {err && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{err}</div>}

      <div className="mt-4 grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="rounded-lg border border-[#d6dce5] bg-white">
            <div className="border-b border-[#eef2f6] px-4 py-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-[#333]">Tiêu đề bài viết <span className="text-red-600">*</span></span>
                <input
                  value={article.title}
                  onChange={(e) => {
                    const v = e.target.value;
                    update({ title: v, slug: isNew ? slugify(v) : article.slug });
                  }}
                  className="w-full rounded border border-[#d6dce5] px-3 py-2 text-lg font-medium outline-none focus:border-[#1565c0]"
                />
              </label>
            </div>

            <>
              <EditorToolbar editor={editor} onInsertImage={() => fileRef.current?.click()} />
              <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPickImage} />
              <div className="border-b border-[#eef2f6] bg-[#f8fbff] px-4 py-2 text-xs text-[#5f6b7a]">
                Có thể dán ảnh từ clipboard (Ctrl+V) hoặc kéo thả ảnh vào editor. Ảnh sẽ được tải thẳng lên Laravel Storage.
              </div>
              <div
                className="min-h-[420px]"
                onPasteCapture={handlePaste}
                onDropCapture={handleDrop}
                onDragOver={(e) => {
                  if (Array.from(e.dataTransfer.items || []).some((i) => i.kind === "file" && i.type.startsWith("image/"))) {
                    e.preventDefault();
                  }
                }}
              >
                <EditorContent editor={editor} />
              </div>
            </>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-[#d6dce5] bg-white p-4">
            <h2 className="text-sm font-semibold text-[#1a1a1a]">Thông tin bài viết</h2>
            <div className="mt-3 space-y-3 text-sm">
              <label className="block">
                <span className="mb-1 block font-medium">đơn vị</span>
                <select value={article.companyId} onChange={(e) => update({ companyId: e.target.value, menuId: "" })} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                  <option value="">-- Chọn đơn vị --</option>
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
            </div>
          </div>

          <div className="rounded-lg border border-[#d6dce5] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1a1a1a]">Hình ảnh trong bài</h2>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2 py-1 text-xs hover:bg-[#f5f7fa] disabled:opacity-60">
                <ImagePlus size={14} /> Thêm ảnh
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {(article.images || []).length === 0 && (
                <div className="text-xs text-[#7a8694]">Chưa có ảnh. Ảnh chèn vào bài sẽ được lưu tại Laravel Storage <code>/uploads/...</code>.</div>
              )}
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
                  <button type="button" onClick={() => { navigator.clipboard.writeText(img.path); }} className="text-[11px] text-[#1565c0] hover:underline">Copy</button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#d6dce5] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1a1a1a]">Tài liệu đính kèm (PDF, Word)</h2>
              <button type="button" onClick={() => attFileRef.current?.click()} disabled={uploading} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2 py-1 text-xs hover:bg-[#f5f7fa] disabled:opacity-60">
                <Paperclip size={14} /> Thêm file
              </button>
            </div>
            <input ref={attFileRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip" multiple className="hidden" onChange={onPickAttachment} />
            <div className="mt-3 space-y-2">
              {(article.attachments || []).length === 0 && (
                <div className="text-xs text-[#7a8694]">Chưa có file đính kèm. Người xem bài viết sẽ thấy mục tải xuống ở cuối bài.</div>
              )}
              {(article.attachments || []).map((att) => (
                <div key={att.path} className="flex items-center gap-2 rounded border border-[#eef2f6] p-2">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f5f7fa] text-[#1565c0]"><Paperclip size={16} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[#333]">{att.name}</div>
                    <div className="truncate text-[11px] text-[#7a8694]">
                      {att.path}
                      {att.size ? ` · ${(att.size / 1024 / 1024) >= 1 ? `${(att.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(att.size / 1024))} KB`}` : ""}
                    </div>
                  </div>
                  <a href={att.path} download={att.name} className="text-[11px] text-[#1565c0] hover:underline">Tải</a>
                  <button type="button" onClick={() => removeAttachment(att.path)} className="text-[11px] text-[#c62828] hover:underline" title="Xóa file đính kèm">
                    <Trash2 size={13} />
                  </button>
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
  const btn = (active: boolean) => `rounded px-2 py-1 text-sm ${active ? "bg-[#e8f1fb] text-[#1565c0]" : "text-[#444] hover:bg-[#f0f4f8]"}`;
  const setLink = () => {
    const prev = editor.getAttributes("link").href;
    const url = window.prompt("Nhập URL liên kết:", prev || "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };
  const addYoutube = () => {
    const url = window.prompt("Nhập URL YouTube:");
    if (url) editor.commands.setYoutubeVideo({ src: url, width: 640, height: 360 });
  };
  const addTable = () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-[#eef2f6] bg-[#fbfcfd] px-3 py-2">
      <select
        className="rounded border border-[#d6dce5] px-2 py-1 text-sm"
        defaultValue=""
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") editor.chain().focus().setParagraph().run();
          if (v === "h1") editor.chain().focus().toggleHeading({ level: 1 }).run();
          if (v === "h2") editor.chain().focus().toggleHeading({ level: 2 }).run();
          if (v === "h3") editor.chain().focus().toggleHeading({ level: 3 }).run();
          e.target.value = "";
        }}
      >
        <option value="">Kiểu đoạn</option>
        <option value="p">Đoạn văn</option>
        <option value="h1">Tiêu đề H1</option>
        <option value="h2">Tiêu đề H2</option>
        <option value="h3">Tiêu đề H3</option>
      </select>
      <select
        className="rounded border border-[#d6dce5] px-2 py-1 text-sm"
        defaultValue=""
        onChange={(e) => {
          const v = e.target.value;
          if (v) editor.chain().focus().setMark("textStyle", { fontSize: v }).run();
          e.target.value = "";
        }}
      >
        <option value="">Cỡ chữ</option>
        {["12px", "14px", "16px", "18px", "20px", "24px", "28px", "32px"].map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      <select
        className="rounded border border-[#d6dce5] px-2 py-1 text-sm"
        defaultValue=""
        onChange={(e) => {
          const v = e.target.value;
          if (v) editor.chain().focus().setMark("textStyle", { fontFamily: v }).run();
          e.target.value = "";
        }}
      >
        <option value="">Font</option>
        <option value="Arial">Arial</option>
        <option value="Times New Roman">Times New Roman</option>
        <option value="Tahoma">Tahoma</option>
        <option value="Verdana">Verdana</option>
      </select>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button type="button" className={btn(editor.isActive("bold"))} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></button>
      <button type="button" className={btn(editor.isActive("italic"))} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></button>
      <button type="button" className={btn(editor.isActive("underline"))} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></button>
      <button type="button" className={btn(editor.isActive("strike"))} onClick={() => editor.chain().focus().toggleStrike().run()}><s>S</s></button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button type="button" className={btn(editor.isActive({ textAlign: "left" }))} onClick={() => editor.chain().focus().setTextAlign("left").run()}>Trái</button>
      <button type="button" className={btn(editor.isActive({ textAlign: "center" }))} onClick={() => editor.chain().focus().setTextAlign("center").run()}>Giữa</button>
      <button type="button" className={btn(editor.isActive({ textAlign: "right" }))} onClick={() => editor.chain().focus().setTextAlign("right").run()}>Phải</button>
      <button type="button" className={btn(editor.isActive({ textAlign: "justify" }))} onClick={() => editor.chain().focus().setTextAlign("justify").run()}>Đều</button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button type="button" className={btn(editor.isActive("bulletList"))} onClick={() => editor.chain().focus().toggleBulletList().run()}>• DS</button>
      <button type="button" className={btn(editor.isActive("orderedList"))} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. DS</button>
      <button type="button" className={btn(editor.isActive("blockquote"))} onClick={() => editor.chain().focus().toggleBlockquote().run()}>Trích dẫn</button>
      <button type="button" className={btn(editor.isActive("callout"))} onClick={() => editor.chain().focus().insertContent({ type: "callout", content: [{ type: "paragraph", content: [{ type: "text", text: "Ghi chú: " }] }] }).run()}>Callout</button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <button type="button" className={btn(false)} onClick={setLink}>Link</button>
      <button type="button" className={btn(false)} onClick={onInsertImage}>Ảnh</button>
      <button type="button" className={btn(false)} onClick={addTable}>Bảng</button>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().addColumnAfter().run()}>+Cột</button>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().deleteColumn().run()}>-Cột</button>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().addRowAfter().run()}>+Hàng</button>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().deleteRow().run()}>-Hàng</button>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().deleteTable().run()}>Xóa bảng</button>
      <button type="button" className={btn(false)} onClick={addYoutube}>YouTube</button>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().setHorizontalRule().run()}>HR</button>
      <div className="mx-1 h-5 w-px bg-[#d6dce5]" />
      <div className="inline-flex items-center gap-1 text-sm text-[#555]">
        <span className="mr-0.5">Màu chữ</span>
        {[
          { name: "Mặc định", value: "" },
          { name: "Đen", value: "#1a1a1a" },
          { name: "Xám", value: "#666666" },
          { name: "Đỏ", value: "#d32f2f" },
          { name: "Cam", value: "#f57c00" },
          { name: "Xanh lá", value: "#388e3c" },
          { name: "Xanh dương", value: "#1565c0" },
          { name: "Tím", value: "#7b1fa2" },
        ].map((c) => (
          <button
            key={c.name}
            type="button"
            title={c.name}
            onClick={() => c.value ? editor.chain().focus().setColor(c.value).run() : editor.chain().focus().unsetColor().run()}
            className="relative h-5 w-5 rounded border border-[#cfd7e2] hover:scale-110"
            style={{ backgroundColor: c.value || "#ffffff" }}
          >
            {!c.value && <span className="absolute inset-0 flex items-center justify-center text-[10px] leading-none text-[#999]">×</span>}
          </button>
        ))}
      </div>
      <div className="inline-flex items-center gap-1 text-sm text-[#555]">
        <span className="mr-0.5">Nền</span>
        {[
          { name: "Không nền", value: "" },
          { name: "Vàng", value: "#fff59d" },
          { name: "Xanh nhạt", value: "#bbdefb" },
          { name: "Xanh lá nhạt", value: "#c8e6c9" },
          { name: "Cam nhạt", value: "#ffe0b2" },
          { name: "Hồng nhạt", value: "#f8bbd0" },
          { name: "Xám nhạt", value: "#eeeeee" },
        ].map((c) => (
          <button
            key={c.name}
            type="button"
            title={c.name}
            onClick={() => c.value ? editor.chain().focus().setHighlight({ color: c.value }).run() : editor.chain().focus().unsetHighlight().run()}
            className="relative h-5 w-5 rounded border border-[#cfd7e2] hover:scale-110"
            style={{ backgroundColor: c.value || "#ffffff" }}
          >
            {!c.value && <span className="absolute inset-0 flex items-center justify-center text-[10px] leading-none text-[#999]">×</span>}
          </button>
        ))}
      </div>
      <button type="button" className={btn(false)} onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>Xóa định dạng</button>
    </div>
  );
}
