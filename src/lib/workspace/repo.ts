import { db } from "./db";
import type { Article, Company, MenuData, WorkspaceData, ImageBlobRecord } from "@/lib/data/types";
import { nowIso, uid, slugify } from "@/lib/utils";

export async function isWorkspaceSeeded(): Promise<boolean> {
  const m = await db.meta.get("seeded");
  return m?.value === "1";
}

export async function markSeeded() {
  await db.meta.put({ key: "seeded", value: "1" });
}

export async function clearWorkspace() {
  await db.transaction("rw", [db.companies, db.menus, db.articles, db.images, db.attachments, db.meta], async () => {
    await Promise.all([db.companies.clear(), db.menus.clear(), db.articles.clear(), db.images.clear(), db.attachments.clear(), db.meta.clear()]);
  });
}

export async function seedWorkspace(data: { companies: Company[]; menus: MenuData[]; articles: Article[] }) {
  await db.transaction("rw", [db.companies, db.menus, db.articles, db.attachments, db.meta], async () => {
    await db.companies.clear();
    await db.menus.clear();
    await db.articles.clear();
    await db.attachments.clear();
    await db.companies.bulkPut(data.companies);
    await db.menus.bulkPut(data.menus);
    await db.articles.bulkPut(data.articles);
    await db.meta.put({ key: "seeded", value: "1" });
    await db.meta.put({ key: "seededAt", value: nowIso() });
  });
}

export async function getAllCompanies(): Promise<Company[]> {
  return (await db.companies.toArray()).sort((a, b) => a.order - b.order);
}
export async function getCompany(id: string) { return db.companies.get(id); }
export async function upsertCompany(company: Company) { await db.companies.put(company); }
export async function deleteCompany(id: string) {
  await db.transaction("rw", [db.companies, db.menus, db.articles, db.images, db.attachments], async () => {
    await db.companies.delete(id);
    await db.menus.delete(id);
    const arts = await db.articles.where("companyId").equals(id).toArray();
    await db.articles.where("companyId").equals(id).delete();
    await db.images.where("companyId").equals(id).delete();
    await db.attachments.where("companyId").equals(id).delete();
  });
}

export async function getMenu(companyId: string): Promise<MenuData | undefined> {
  return db.menus.get(companyId);
}
export async function saveMenu(menu: MenuData) { await db.menus.put(menu); }

export async function getArticlesByCompany(companyId: string): Promise<Article[]> {
  const items = await db.articles.where("companyId").equals(companyId).toArray();
  return items.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}
export async function getArticle(id: string) { return db.articles.get(id); }
export async function upsertArticle(article: Article) { await db.articles.put(article); }

/** Gỡ khỏi workspace các ảnh của bài viết không còn được dùng trong nội dung (theo path). */
export async function pruneArticleImages(articleId: string, keepPaths: string[]): Promise<string[]> {
  const imgs = await db.images.where("articleId").equals(articleId).toArray();
  const keep = new Set(keepPaths);
  const removed: string[] = [];
  for (const img of imgs) {
    if (!keep.has(img.path)) {
      await db.images.delete(img.path);
      removed.push(img.path);
    }
  }
  return removed;
}

export async function deleteArticle(id: string): Promise<{ slug?: string; companyId?: string; imagePaths: string[]; attachmentPaths: string[]; imageDirs: string[] }> {
  const art = await db.articles.get(id);
  const imgs = await db.images.where("articleId").equals(id).toArray();
  const atts = await db.attachments.where("articleId").equals(id).toArray();
  await db.articles.delete(id);
  await db.images.where("articleId").equals(id).delete();
  await db.attachments.where("articleId").equals(id).delete();
  const dirs = new Set<string>();
  for (const img of [...imgs, ...atts]) dirs.add(img.path.replace(/\/[^/]+$/, ""));
  if (art) {
    dirs.add(`/uploads/${art.companyId}/${art.slug}`);
    dirs.add(`/uploads/${art.companyId}/${art.id}`);
  }
  return { slug: art?.slug, companyId: art?.companyId, imagePaths: imgs.map((i) => i.path), attachmentPaths: atts.map((i) => i.path), imageDirs: [...dirs] };
}

export async function getAllArticles(): Promise<Article[]> { return db.articles.toArray(); }

export async function putImage(record: ImageBlobRecord) { await db.images.put(record); }
export async function getImage(path: string) { return db.images.get(path); }
export async function getImagesByArticle(articleId: string) { return db.images.where("articleId").equals(articleId).toArray(); }
export async function getImagesByCompany(companyId: string) { return db.images.where("companyId").equals(companyId).toArray(); }
export async function deleteImage(path: string) { await db.images.delete(path); }

export async function putAttachment(record: ImageBlobRecord) { await db.attachments.put(record); }
export async function getAttachmentsByArticle(articleId: string) { return db.attachments.where("articleId").equals(articleId).toArray(); }
export async function deleteAttachment(path: string) { await db.attachments.delete(path); }

export async function exportWorkspace(): Promise<WorkspaceData> {
  const [companies, menusArr, articles, images, attachments] = await Promise.all([
    getAllCompanies(),
    db.menus.toArray(),
    db.articles.toArray(),
    db.images.toArray(),
    db.attachments.toArray(),
  ]);
  const menus: Record<string, MenuData> = {};
  for (const m of menusArr) menus[m.companyId] = m;
  const articlesByCompany: Record<string, Article[]> = {};
  for (const a of articles) {
    if (!articlesByCompany[a.companyId]) articlesByCompany[a.companyId] = [];
    articlesByCompany[a.companyId].push(a);
  }
  const imageBlobs: Record<string, ImageBlobRecord> = {};
  for (const img of images) imageBlobs[img.path] = img;
  const attachmentBlobs: Record<string, ImageBlobRecord> = {};
  for (const att of attachments) attachmentBlobs[att.path] = att;
  return { companies, menus, articles: articlesByCompany, imageBlobs, attachmentBlobs };
}

export async function syncWorkspaceToProject(opts?: { deletedFiles?: string[]; deletedDirs?: string[] }): Promise<{ companies: number; imagesWritten: number; imagesRemoved: number }> {
  const data = await exportWorkspace();
  const manifest = {
    companies: data.companies,
    menus: data.menus,
    articles: data.articles,
    deletedFiles: opts?.deletedFiles || [],
    deletedDirs: opts?.deletedDirs || [],
  };
  const form = new FormData();
  form.append("manifest", JSON.stringify(manifest));
  for (const img of Object.values(data.imageBlobs || {})) {
    form.append(`image:${img.path}`, img.blob, img.name || "image");
  }
  for (const att of Object.values(data.attachmentBlobs || {})) {
    form.append(`attachment:${att.path}`, att.blob, att.name || "attachment");
  }
  const res = await fetch("/api/workspace/save", { method: "POST", body: form });
  let json: any;
  try { json = await res.json(); }
  catch { throw new Error("Không đọc được phản hồi từ máy chủ"); }
  if (!res.ok) throw new Error(json?.error || "Lưu vào project thất bại");
  return { companies: json.companies ?? 0, imagesWritten: json.imagesWritten ?? 0, imagesRemoved: json.imagesRemoved ?? 0 };
}

export async function importWorkspace(data: WorkspaceData) {

  await db.transaction("rw", [db.companies, db.menus, db.articles, db.images, db.attachments, db.meta], async () => {
    await Promise.all([db.companies.clear(), db.menus.clear(), db.articles.clear(), db.images.clear(), db.attachments.clear()]);
    await db.companies.bulkPut(data.companies || []);
    const menus = Object.values(data.menus || {});
    if (menus.length) await db.menus.bulkPut(menus);
    const arts = Object.values(data.articles || {}).flat();
    if (arts.length) await db.articles.bulkPut(arts);
    const imgs = Object.values(data.imageBlobs || {});
    if (imgs.length) await db.images.bulkPut(imgs);
    const atts = Object.values(data.attachmentBlobs || {});
    if (atts.length) await db.attachments.bulkPut(atts);
    await db.meta.put({ key: "seeded", value: "1" });
    await db.meta.put({ key: "importedAt", value: nowIso() });
  });
}

export function newCompany(partial: Partial<Company>): Company {
  const name = partial.name || "Công ty mới";
  const id = partial.id || slugify(name) || uid("c");
  return {
    id,
    slug: partial.slug || slugify(name) || id,
    name,
    description: partial.description || "",
    status: partial.status || "active",
    order: partial.order ?? 0,
    createdAt: partial.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function newArticle(companyId: string, menuId: string, title: string): Article {
  const id = uid("art");
  return {
    id,
    companyId,
    menuId,
    title,
    slug: slugify(title) || id,
    description: "",
    status: "draft",
    order: 0,
    content: { type: "doc", content: [{ type: "paragraph" }] },
    images: [],
    attachments: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}
