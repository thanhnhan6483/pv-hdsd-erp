import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";
import { getLocalSessionUsername, isLocalSession } from "@/lib/local-auth";
import {
  getSafeUploadPath,
  getUploadsRoot,
  LocalStoreError,
  readAllArticles,
  readCompanies,
  readCompanyArticles,
  readCompanyMenu,
  readSettings,
  readSnapshot,
  markLocalUpload,
  removeLocalUpload,
  removeLocalCompanyData,
  removeLocalUploadsByCompany,
  resetLocalData,
  uploadExists,
  withLocalStoreLock,
  writeCompanyArticles,
  writeCompanyMenu,
  writeCompanies,
  writeSettings,
  writeSnapshot,
  type LocalSnapshot,
} from "@/lib/local-store";
import type { Article, Company, MenuData, MenuNode } from "@/lib/data/types";
import { nowIso, uid } from "@/lib/utils";

export const runtime = "nodejs";

interface MediaItem {
  id: string;
  companyId: string;
  articleId: string;
  type: "image" | "attachment";
  name: string;
  storedName: string;
  path: string;
  url: string;
  mime?: string | null;
  size?: number | null;
  updatedAt: string;
}

interface MediaReference {
  id: string;
  name: string;
  path: string;
  type: "image" | "attachment";
  mime?: string;
  size?: number;
}

function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredId(value: string): string {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(value)) throw new LocalStoreError("Mã dữ liệu không hợp lệ.");
  return value;
}

async function requestJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await req.json();
    if (!record(body)) throw new LocalStoreError("Dữ liệu JSON không hợp lệ.");
    return body;
  } catch (error) {
    if (error instanceof LocalStoreError) throw error;
    throw new LocalStoreError("Không đọc được dữ liệu JSON.");
  }
}

async function findArticle(id: string): Promise<Article | undefined> {
  return (await readAllArticles()).find((article) => article.id === id);
}

function mediaReferences(article: Article): MediaReference[] {
  return [
    ...(article.images || []).map((image) => ({ ...image, type: "image" as const })),
    ...(article.attachments || []).map((attachment) => ({ ...attachment, type: "attachment" as const })),
  ];
}

function menuWithoutArticle(nodes: MenuNode[], articleId: string): MenuNode[] {
  const result: MenuNode[] = [];
  for (const node of nodes) {
    if (node.type === "article" && node.articleId === articleId) continue;
    if (node.type === "group") {
      result.push({ ...node, children: menuWithoutArticle(node.children || [], articleId) });
    } else {
      result.push(node);
    }
  }
  return result;
}

async function deleteAssetIfUnused(publicPath: string): Promise<boolean> {
  const referenced = (await readAllArticles()).some((article) =>
    mediaReferences(article).some((item) => item.path === publicPath),
  );
  if (referenced) return false;
  const usedAsLogo = (await readCompanies()).some((company) => company.logo === publicPath);
  if (usedAsLogo) return false;
  return removeLocalUpload(publicPath);
}

async function detachMediaPath(publicPath: string): Promise<void> {
  const companies = await readCompanies();
  for (const company of companies) {
    const articles = await readCompanyArticles(company.id);
    let changed = false;
    const updated = articles.map((article) => {
      const images = (article.images || []).filter((item) => item.path !== publicPath);
      const attachments = (article.attachments || []).filter((item) => item.path !== publicPath);
      if (images.length !== (article.images || []).length || attachments.length !== (article.attachments || []).length) {
        changed = true;
        return { ...article, images, attachments, updatedAt: nowIso() };
      }
      return article;
    });
    if (changed) await writeCompanyArticles(company.id, updated);
  }
  await removeLocalUpload(publicPath);
}

async function listMedia(companyId: string, type?: "image" | "attachment"): Promise<MediaItem[]> {
  const articles = await readCompanyArticles(companyId);
  const byPath = new Map<string, MediaItem>();
  for (const article of articles) {
    for (const item of mediaReferences(article)) {
      if (type && item.type !== type) continue;
      if (byPath.has(item.path) || !(await uploadExists(item.path))) continue;
      const filePath = getSafeUploadPath(item.path);
      const fileInfo = await stat(filePath);
      byPath.set(item.path, {
        id: item.id,
        companyId,
        articleId: article.id,
        type: item.type,
        name: item.name,
        storedName: path.basename(item.path),
        path: item.path,
        url: item.path,
        mime: item.mime || null,
        size: item.size ?? fileInfo.size,
        updatedAt: article.updatedAt,
      });
    }
  }
  return [...byPath.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function countGroups(nodes: MenuNode[]): number {
  return nodes.reduce(
    (total, node) => total + (node.type === "group" ? 1 + countGroups(node.children || []) : 0),
    0,
  );
}

async function dashboardStats() {
  const companies = await readCompanies();
  const entries = await Promise.all(
    companies.map(async (company) => [
      await readCompanyMenu(company.id),
      await readCompanyArticles(company.id),
    ] as const),
  );
  const articles = entries.flatMap(([, items]) => items);
  return {
    companies: companies.length,
    groups: entries.reduce((total, [menu]) => total + countGroups(menu?.items || []), 0),
    articles: articles.length,
    published: articles.filter((article) => article.status === "published").length,
    draft: articles.filter((article) => article.status === "draft").length,
    media: articles.reduce((total, article) => total + mediaReferences(article).length, 0),
  };
}

async function saveArticle(article: Article, pruneUnusedMedia = true): Promise<{ article: Article; mediaRemoved: number }> {
  if (!article.id || !article.companyId || !article.title || !article.slug || !record(article.content)) {
    throw new LocalStoreError("Thông tin bài viết chưa đầy đủ.");
  }
  requiredId(article.id);
  requiredId(article.companyId);
  const companies = await readCompanies();
  if (!companies.some((company) => company.id === article.companyId)) {
    throw new LocalStoreError("Không tìm thấy đơn vị của bài viết.", 404);
  }

  const existing = await findArticle(article.id);
  const saved: Article = {
    ...article,
    createdAt: article.createdAt || existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
    images: Array.isArray(article.images) ? article.images : [],
    attachments: Array.isArray(article.attachments) ? article.attachments : [],
  };
  if (existing && existing.companyId !== saved.companyId) {
    const previous = await readCompanyArticles(existing.companyId);
    await writeCompanyArticles(existing.companyId, previous.filter((item) => item.id !== saved.id));
  }
  const current = await readCompanyArticles(saved.companyId);
  const next = current.filter((item) => item.id !== saved.id);
  next.push(saved);
  await writeCompanyArticles(saved.companyId, next);

  let mediaRemoved = 0;
  if (pruneUnusedMedia && existing) {
    const retained = new Set(mediaReferences(saved).map((item) => item.path));
    for (const oldMedia of mediaReferences(existing)) {
      if (!retained.has(oldMedia.path) && await deleteAssetIfUnused(oldMedia.path)) mediaRemoved++;
    }
  }
  return { article: saved, mediaRemoved };
}

function validateSnapshot(value: unknown): { snapshot: LocalSnapshot; articleCount: number } {
  if (!record(value) || !Array.isArray(value.companies)) {
    throw new LocalStoreError("File nhập phải có danh sách companies.");
  }
  const companies = value.companies.map((item) => {
    if (!record(item) || typeof item.id !== "string" || typeof item.slug !== "string" || typeof item.name !== "string") {
      throw new LocalStoreError("Thông tin đơn vị trong file nhập không hợp lệ.");
    }
    return item as unknown as Company;
  });
  const companyIds = new Set(companies.map((company) => company.id));
  if (companyIds.size !== companies.length) throw new LocalStoreError("File nhập có mã đơn vị bị trùng.");

  const menus: Record<string, MenuData> = {};
  if (Array.isArray(value.menus)) {
    for (const item of value.menus) {
      if (record(item) && typeof item.companyId === "string" && Array.isArray(item.items)) {
        menus[item.companyId] = item as unknown as MenuData;
      }
    }
  } else if (record(value.menus)) {
    for (const [id, item] of Object.entries(value.menus)) {
      if (record(item) && Array.isArray(item.items)) menus[id] = { ...item, companyId: id } as unknown as MenuData;
    }
  }

  const articles: Record<string, Article[]> = {};
  if (Array.isArray(value.articles)) {
    for (const item of value.articles) {
      if (!record(item) || typeof item.companyId !== "string" || typeof item.id !== "string") {
        throw new LocalStoreError("Bài viết trong file nhập không hợp lệ.");
      }
      (articles[item.companyId] ||= []).push(item as unknown as Article);
    }
  } else if (record(value.articles)) {
    for (const [id, items] of Object.entries(value.articles)) {
      if (!Array.isArray(items) || items.some((item) => !record(item) || typeof item.id !== "string")) {
        throw new LocalStoreError("Danh sách bài viết trong file nhập không hợp lệ.");
      }
      articles[id] = items as Article[];
    }
  } else {
    throw new LocalStoreError("File nhập phải có danh sách articles.");
  }

  for (const id of Object.keys(articles)) {
    if (!companyIds.has(id)) throw new LocalStoreError("File nhập có bài viết thuộc đơn vị không tồn tại.");
  }
  for (const id of Object.keys(menus)) {
    if (!companyIds.has(id)) throw new LocalStoreError("File nhập có menu thuộc đơn vị không tồn tại.");
  }

  return {
    snapshot: { companies, menus, articles },
    articleCount: Object.values(articles).reduce((total, items) => total + items.length, 0),
  };
}

async function importJson(value: unknown) {
  const { snapshot, articleCount } = validateSnapshot(value);
  await writeSnapshot(snapshot);
  return { companies: snapshot.companies.length, articles: articleCount };
}

async function uploadFile(req: NextRequest): Promise<MediaItem> {
  const form = await req.formData();
  const file = form.get("file");
  const companyId = String(form.get("companyId") || "");
  const articleId = String(form.get("articleId") || "");
  const articleSlug = String(form.get("articleSlug") || articleId);
  const type = String(form.get("type") || "");
  if (!(file instanceof File) || !file.size) throw new LocalStoreError("Chưa chọn file để tải lên.");
  if (type !== "image" && type !== "attachment") throw new LocalStoreError("Loại file không hợp lệ.");
  const settings = await readSettings();
  const maxBytes = settings.maxUploadMb * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new LocalStoreError(`File vượt quá dung lượng tối đa ${settings.maxUploadMb} MB.`);
  }
  const ext = path.extname(file.name).toLowerCase().replace(/^\./, "");
  if (type === "attachment" && settings.allowedAttachmentExt.trim()) {
    const allowed = settings.allowedAttachmentExt.split(",").map((s) => s.trim().toLowerCase().replace(/^\./, "")).filter(Boolean);
    if (allowed.length && (!ext || !allowed.includes(ext))) {
      throw new LocalStoreError(`Định dạng .${ext || "?"} không được phép đính kèm. Định dạng cho phép: ${allowed.join(", ")}.`);
    }
  }
  if (type === "image") {
    const imageExts = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"];
    if (!file.type.startsWith("image/") && !imageExts.includes(ext)) {
      throw new LocalStoreError("Chỉ được tải lên file hình ảnh.");
    }
  }
  requiredId(companyId);
  requiredId(articleId);
  const companies = await readCompanies();
  if (!companies.some((company) => company.id === companyId)) throw new LocalStoreError("Không tìm thấy đơn vị.", 404);
  const safeSlug = /^[A-Za-z0-9_-]{1,120}$/.test(articleSlug) ? articleSlug : articleId;
  const originalName = path.basename(file.name).replace(/[^\w.-]/g, "_").slice(0, 120) || "upload";
  const id = uid("file");
  const storedName = `${id}-${originalName}`;
  const publicPath = `/uploads/${companyId}/${safeSlug}${type === "attachment" ? "/attachments" : ""}/${storedName}`;
  const filePath = getSafeUploadPath(publicPath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, Buffer.from(await file.arrayBuffer()));
  await markLocalUpload(publicPath);
  return {
    id,
    companyId,
    articleId,
    type,
    name: file.name,
    storedName,
    path: publicPath,
    url: publicPath,
    mime: file.type || null,
    size: file.size,
    updatedAt: nowIso(),
  };
}

async function uploadCompanyLogo(req: NextRequest, companyId: string): Promise<Company> {
  const id = requiredId(companyId);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new LocalStoreError("Chưa chọn file logo để tải lên.");
  const settings = await readSettings();
  if (file.size > settings.maxUploadMb * 1024 * 1024) {
    throw new LocalStoreError(`Logo vượt quá dung lượng tối đa ${settings.maxUploadMb} MB.`);
  }
  const ext = path.extname(file.name).toLowerCase().replace(/^\./, "");
  const imageExts = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"];
  if (!file.type.startsWith("image/") && !imageExts.includes(ext)) {
    throw new LocalStoreError("Chỉ được tải lên file hình ảnh cho logo.");
  }
  const companies = await readCompanies();
  const existing = companies.find((company) => company.id === id);
  if (!existing) throw new LocalStoreError("Không tìm thấy đơn vị.", 404);
  const safeName = path.basename(file.name).replace(/[^\w.-]/g, "_").slice(0, 120) || "logo";
  const storedName = `logo-${uid("img")}-${safeName}`;
  const publicPath = `/uploads/${id}/logo/${storedName}`;
  const filePath = getSafeUploadPath(publicPath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, Buffer.from(await file.arrayBuffer()));
  await markLocalUpload(publicPath);
  const updated: Company = { ...existing, logo: publicPath, updatedAt: nowIso() };
  await writeCompanies(companies.map((company) => company.id === id ? updated : company));
  if (existing.logo && existing.logo !== publicPath) await deleteAssetIfUnused(existing.logo);
  return updated;
}

async function walkFiles(directory: string): Promise<string[]> {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
  const files = await Promise.all(
    entries.map((entry) => {
      const fullPath = path.join(directory, entry.name);
      return entry.isDirectory() ? walkFiles(fullPath) : Promise.resolve([fullPath]);
    }),
  );
  return files.flat();
}

async function exportZip(): Promise<NextResponse> {
  const zip = new JSZip();
  zip.file("data.json", JSON.stringify(await readSnapshot(), null, 2));
  const uploadsRoot = getUploadsRoot();
  for (const filePath of await walkFiles(uploadsRoot)) {
    const name = path.relative(path.dirname(uploadsRoot), filePath).split(path.sep).join("/");
    zip.file(name, await readFile(filePath));
  }
  const bytes = await zip.generateAsync({ type: "uint8array" });
  const body = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(body).set(bytes);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="hdsd-local-backup.zip"',
    },
  });
}

async function importZip(file: File) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const dataFile = zip.file("data.json") || Object.values(zip.files).find((entry) => !entry.dir && entry.name.endsWith(".json"));
  if (!dataFile) throw new LocalStoreError("ZIP không có file JSON dữ liệu.");
  const imported = await importJson(JSON.parse(await dataFile.async("string")) as unknown);
  let files = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !entry.name.startsWith("uploads/")) continue;
    const publicPath = `/${entry.name}`;
    const target = getSafeUploadPath(publicPath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, await entry.async("nodebuffer"));
    await markLocalUpload(publicPath);
    files++;
  }
  return { ...imported, files };
}

async function handleGet(req: NextRequest, segments: string[]): Promise<NextResponse> {
  if (segments[0] === "auth" && segments[1] === "me") {
    const username = await getLocalSessionUsername(req.cookies.get(AUTH_COOKIE)?.value);
    return username ? json({ user: { username } }) : json({ error: "Phiên đăng nhập đã hết hạn." }, 401);
  }
  if (segments[0] !== "admin") throw new LocalStoreError("Không tìm thấy API.", 404);

  if (segments[1] === "settings" && segments.length === 2) return json({ settings: await readSettings() });
  if (segments[1] === "dashboard") return json(await dashboardStats());
  if (segments[1] === "companies") {
    if (segments.length === 2) return json({ companies: await readCompanies() });
    const id = requiredId(segments[2]);
    const company = (await readCompanies()).find((item) => item.id === id);
    if (segments[3] === "menu") {
      if (!company) throw new LocalStoreError("Không tìm thấy đơn vị.", 404);
      return json({ menu: await readCompanyMenu(id) });
    }
    if (!company) throw new LocalStoreError("Không tìm thấy đơn vị.", 404);
    return json({ company });
  }
  if (segments[1] === "articles") {
    const articles = await readAllArticles();
    if (segments.length === 2) {
      const companyId = req.nextUrl.searchParams.get("companyId");
      return json({ articles: companyId ? articles.filter((item) => item.companyId === companyId) : articles });
    }
    const article = articles.find((item) => item.id === requiredId(segments[2]));
    if (!article) throw new LocalStoreError("Không tìm thấy bài viết.", 404);
    return json({ article });
  }
  if (segments[1] === "media" && segments.length === 2) {
    const companyId = req.nextUrl.searchParams.get("companyId");
    if (!companyId) throw new LocalStoreError("Thiếu mã đơn vị.");
    const typeParam = req.nextUrl.searchParams.get("type");
    const type = typeParam === "image" || typeParam === "attachment" ? typeParam : undefined;
    return json({ items: await listMedia(requiredId(companyId), type) });
  }
  if (segments[1] === "export" && segments[2] === "json") return json(await readSnapshot());
  if (segments[1] === "export" && segments[2] === "zip") return exportZip();
  throw new LocalStoreError("Không tìm thấy API.", 404);
}

async function handleMutation(req: NextRequest, segments: string[]): Promise<NextResponse> {
  const method = req.method;
  if (segments[0] !== "admin") throw new LocalStoreError("Không tìm thấy API.", 404);

  if (segments[1] === "settings" && segments.length === 2) {
    if (method === "PUT") {
      const body = await requestJson(req);
      const settings = await writeSettings(body);
      return json({ settings });
    }
  }

  if (segments[1] === "companies") {
    if (segments.length === 2 && method === "POST") {
      const body = await requestJson(req);
      const company = body as unknown as Company;
      if (typeof company.id !== "string" || typeof company.slug !== "string" || typeof company.name !== "string") {
        throw new LocalStoreError("Thông tin đơn vị chưa đầy đủ.");
      }
      requiredId(company.id);
      const companies = await readCompanies();
      if (companies.some((item) => item.id === company.id || item.slug === company.slug)) {
        throw new LocalStoreError("Mã hoặc slug đơn vị đã tồn tại.", 409);
      }
      const saved = { ...company, createdAt: company.createdAt || nowIso(), updatedAt: nowIso() };
      await writeCompanies([...companies, saved]);
      return json({ company: saved }, 201);
    }
    if (segments.length === 3) {
      const id = requiredId(segments[2]);
      const companies = await readCompanies();
      const existing = companies.find((item) => item.id === id);
      if (!existing) throw new LocalStoreError("Không tìm thấy đơn vị.", 404);
      if (method === "GET") return json({ company: existing });
      if (method === "PUT") {
        const body = await requestJson(req);
        const updated = body as unknown as Company;
        if (typeof updated.name !== "string" || typeof updated.slug !== "string") {
          throw new LocalStoreError("Thông tin đơn vị chưa đầy đủ.");
        }
        if (companies.some((item) => item.id !== id && item.slug === updated.slug)) {
          throw new LocalStoreError("Slug đơn vị đã tồn tại.", 409);
        }
        const saved = { ...existing, ...updated, id, createdAt: existing.createdAt, updatedAt: nowIso() };
        await writeCompanies(companies.map((item) => item.id === id ? saved : item));
        if (existing.logo && existing.logo !== saved.logo) await deleteAssetIfUnused(existing.logo);
        return json({ company: saved });
      }
      if (method === "DELETE") {
        await writeCompanies(companies.filter((item) => item.id !== id));
        await removeLocalCompanyData(id);
        await removeLocalUploadsByCompany(id);
        return json({ ok: true });
      }
    }
    if (segments.length === 4 && segments[3] === "logo" && method === "POST") {
      const company = await uploadCompanyLogo(req, segments[2]);
      return json({ company });
    }
    if (segments.length === 4 && segments[3] === "menu") {
      const companyId = requiredId(segments[2]);
      if (!(await readCompanies()).some((company) => company.id === companyId)) {
        throw new LocalStoreError("Không tìm thấy đơn vị.", 404);
      }
      const body = await requestJson(req);
      if (!Array.isArray(body.items)) throw new LocalStoreError("Menu không hợp lệ.");
      const menu: MenuData = { companyId, items: body.items as MenuNode[] };
      await writeCompanyMenu(menu);
      return json({ menu });
    }
  }

  if (segments[1] === "articles") {
    if (segments.length === 4 && segments[3] === "duplicate" && method === "POST") {
      const article = await findArticle(requiredId(segments[2]));
      if (!article) throw new LocalStoreError("Không tìm thấy bài viết.", 404);
      const articles = await readCompanyArticles(article.companyId);
      const baseSlug = `${article.slug}-copy`;
      let slug = baseSlug;
      let suffix = 2;
      while (articles.some((item) => item.slug === slug)) slug = `${baseSlug}-${suffix++}`;
      const duplicate: Article = {
        ...article,
        id: uid("art"),
        title: `${article.title} (Sao chép)`,
        slug,
        status: "draft",
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      await writeCompanyArticles(article.companyId, [...articles, duplicate]);
      return json({ article: duplicate }, 201);
    }
    if (segments.length === 3 && method === "PUT") {
      const id = requiredId(segments[2]);
      const body = await requestJson(req);
      const article = { ...body, id } as unknown as Article;
      const settings = await readSettings();
      const saved = await saveArticle(article, body.pruneUnusedMedia !== false && settings.autoPruneMedia);
      return json(saved);
    }
    if (segments.length === 3 && method === "DELETE") {
      const id = requiredId(segments[2]);
      const article = await findArticle(id);
      if (!article) throw new LocalStoreError("Không tìm thấy bài viết.", 404);
      const articles = await readCompanyArticles(article.companyId);
      await writeCompanyArticles(article.companyId, articles.filter((item) => item.id !== id));
      const menu = await readCompanyMenu(article.companyId);
      if (menu) await writeCompanyMenu({ ...menu, items: menuWithoutArticle(menu.items, id) });
      let mediaRemoved = 0;
      for (const media of mediaReferences(article)) {
        if (await deleteAssetIfUnused(media.path)) mediaRemoved++;
      }
      return json({ ok: true, mediaRemoved });
    }
  }

  if (segments[1] === "media") {
    if (segments[2] === "upload" && method === "POST") {
      return json({ item: await uploadFile(req) }, 201);
    }
    if (segments[2] === "by-path" && method === "DELETE") {
      const body = await requestJson(req);
      if (typeof body.path !== "string") throw new LocalStoreError("Thiếu đường dẫn file.");
      await detachMediaPath(body.path);
      return json({ ok: true });
    }
    if (segments.length === 3 && method === "DELETE") {
      const id = requiredId(segments[2]);
      const all = await readAllArticles();
      const item = all.flatMap(mediaReferences).find((media) => media.id === id);
      if (!item) throw new LocalStoreError("Không tìm thấy file media.", 404);
      await detachMediaPath(item.path);
      return json({ ok: true });
    }
  }

  if (segments[1] === "import" && (segments[2] === "json" || segments[2] === "zip") && method === "POST") {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) throw new LocalStoreError("Chưa chọn file nhập dữ liệu.");
    if (file.size > 100 * 1024 * 1024) throw new LocalStoreError("File nhập vượt quá giới hạn 100 MB.");
    if (segments[2] === "json") {
      let value: unknown;
      try {
        value = JSON.parse(await file.text()) as unknown;
      } catch {
        throw new LocalStoreError("File JSON bị lỗi định dạng.");
      }
      return json(await importJson(value));
    }
    return json(await importZip(file));
  }

  if (segments[1] === "reseed" && method === "POST") {
    await resetLocalData();
    const snapshot = await readSnapshot();
    const media = Object.values(snapshot.articles).flat().reduce(
      (total, article) => total + mediaReferences(article).length,
      0,
    );
    return json({
      companies: snapshot.companies.length,
      articles: Object.values(snapshot.articles).flat().length,
      media,
    });
  }

  throw new LocalStoreError("Không tìm thấy API.", 404);
}

async function localApi(req: NextRequest, context: { params: Promise<{ path: string[] }> }): Promise<NextResponse> {
  const { path: segments } = await context.params;
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  try {
    if (!(await isLocalSession(token))) return json({ error: "Chưa đăng nhập hoặc phiên đã hết hạn." }, 401);
    if (req.method === "GET") return await handleGet(req, segments);
    return await withLocalStoreLock(() => handleMutation(req, segments));
  } catch (error) {
    if (error instanceof LocalStoreError) return json({ error: error.message }, error.status);
    console.error(`[local JSON API] ${req.method} /api/backend/${segments.join("/")}:`, error);
    return json({ error: "Không thể xử lý dữ liệu JSON cục bộ." }, 500);
  }
}

export const GET = localApi;
export const POST = localApi;
export const PUT = localApi;
export const PATCH = localApi;
export const DELETE = localApi;
