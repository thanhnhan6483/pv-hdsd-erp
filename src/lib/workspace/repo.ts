import type { Article, Company, MenuData } from "@/lib/data/types";
import { nowIso, uid, slugify } from "@/lib/utils";

export interface MediaItem {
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

export interface DashboardStats {
  companies: number;
  groups: number;
  articles: number;
  published: number;
  draft: number;
  media: number;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/backend${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new Error("Phiên đăng nhập đã hết hạn.");
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || json?.message || `Lỗi máy chủ (${res.status})`);
  }
  return json as T;
}

export interface AppSettings {
  maxUploadMb: number;
  autoPruneMedia: boolean;
  allowedAttachmentExt: string;
}

// Settings
export async function getSettings(): Promise<AppSettings> {
  const data = await apiFetch<{ settings: AppSettings }>("/admin/settings");
  return data.settings;
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const data = await apiFetch<{ settings: AppSettings }>("/admin/settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
  return data.settings;
}

// Dashboard
export async function getDashboardStats(): Promise<DashboardStats> {
  return apiFetch<DashboardStats>("/admin/dashboard");
}

// Companies
export async function getAllCompanies(): Promise<Company[]> {
  const data = await apiFetch<{ companies: Company[] }>("/admin/companies");
  return (data.companies || []).sort((a, b) => a.order - b.order);
}

export async function getCompany(id: string): Promise<Company | undefined> {
  try {
    const data = await apiFetch<{ company: Company }>(`/admin/companies/${encodeURIComponent(id)}`);
    return data.company;
  } catch {
    return undefined;
  }
}

export async function upsertCompany(company: Company, isNew = false): Promise<Company> {
  if (isNew) {
    const data = await apiFetch<{ company: Company }>("/admin/companies", {
      method: "POST",
      body: JSON.stringify(company),
    });
    return data.company;
  }
  const data = await apiFetch<{ company: Company }>(`/admin/companies/${encodeURIComponent(company.id)}`, {
    method: "PUT",
    body: JSON.stringify(company),
  });
  return data.company;
}

export async function deleteCompany(id: string): Promise<void> {
  await apiFetch(`/admin/companies/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function uploadCompanyLogo(companyId: string, file: File): Promise<Company> {
  const form = new FormData();
  form.append("file", file);
  const data = await apiFetch<{ company: Company }>(`/admin/companies/${encodeURIComponent(companyId)}/logo`, {
    method: "POST",
    body: form,
  });
  return data.company;
}

// Menus
export async function getMenu(companyId: string): Promise<MenuData | undefined> {
  try {
    const data = await apiFetch<{ menu: MenuData }>(`/admin/companies/${encodeURIComponent(companyId)}/menu`);
    return data.menu;
  } catch {
    return undefined;
  }
}

export async function saveMenu(menu: MenuData): Promise<MenuData> {
  const data = await apiFetch<{ menu: MenuData }>(`/admin/companies/${encodeURIComponent(menu.companyId)}/menu`, {
    method: "PUT",
    body: JSON.stringify({ items: menu.items }),
  });
  return data.menu;
}

// Articles
export async function getAllArticles(): Promise<Article[]> {
  const data = await apiFetch<{ articles: Article[] }>("/admin/articles");
  return data.articles || [];
}

export async function getArticlesByCompany(companyId: string): Promise<Article[]> {
  const data = await apiFetch<{ articles: Article[] }>(
    `/admin/articles?companyId=${encodeURIComponent(companyId)}`,
  );
  return (data.articles || []).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export async function getArticle(id: string): Promise<Article | undefined> {
  try {
    const data = await apiFetch<{ article: Article }>(`/admin/articles/${encodeURIComponent(id)}`);
    return data.article;
  } catch {
    return undefined;
  }
}

export async function upsertArticle(
  article: Article,
  opts?: { pruneUnusedMedia?: boolean },
): Promise<{ article: Article; mediaRemoved: number }> {
  const payload = { ...article, pruneUnusedMedia: opts?.pruneUnusedMedia ?? true };
  const data = await apiFetch<{ article: Article; mediaRemoved?: number }>(
    `/admin/articles/${encodeURIComponent(article.id)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
  return { article: data.article, mediaRemoved: data.mediaRemoved ?? 0 };
}

export async function duplicateArticle(id: string): Promise<Article> {
  const data = await apiFetch<{ article: Article }>(
    `/admin/articles/${encodeURIComponent(id)}/duplicate`,
    { method: "POST" },
  );
  return data.article;
}

export async function deleteArticle(id: string): Promise<{ mediaRemoved: number }> {
  const data = await apiFetch<{ ok: boolean; mediaRemoved?: number }>(
    `/admin/articles/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return { mediaRemoved: data.mediaRemoved ?? 0 };
}

// Media (Images & Attachments)
export async function getMediaByCompany(
  companyId: string,
  type?: "image" | "attachment",
): Promise<MediaItem[]> {
  const qs = new URLSearchParams({ companyId });
  if (type) qs.set("type", type);
  const data = await apiFetch<{ items: MediaItem[] }>(`/admin/media?${qs.toString()}`);
  return data.items || [];
}

export async function uploadMedia(params: {
  file: File;
  companyId: string;
  articleId?: string;
  articleSlug?: string;
  type: "image" | "attachment";
}): Promise<MediaItem> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("companyId", params.companyId);
  if (params.articleId) form.append("articleId", params.articleId);
  if (params.articleSlug) form.append("articleSlug", params.articleSlug);
  form.append("type", params.type);

  const data = await apiFetch<{ item: MediaItem }>("/admin/media/upload", {
    method: "POST",
    body: form,
  });
  return data.item;
}

export async function deleteMediaById(id: string): Promise<void> {
  await apiFetch(`/admin/media/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function deleteMediaByPath(path: string): Promise<void> {
  await apiFetch("/admin/media/by-path", {
    method: "DELETE",
    body: JSON.stringify({ path }),
  });
}

// Backup / Import / Export / Reseed
export async function downloadExportZip(): Promise<Blob> {
  const res = await fetch("/api/backend/admin/export/zip");
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j?.error || "Xuất ZIP thất bại");
  }
  return res.blob();
}

export async function fetchExportJson(): Promise<Record<string, unknown>> {
  return apiFetch<Record<string, unknown>>("/admin/export/json");
}

export async function uploadImportJson(file: File): Promise<{ companies: number; articles: number }> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<{ companies: number; articles: number }>("/admin/import/json", {
    method: "POST",
    body: form,
  });
}

export async function uploadImportZip(
  file: File,
): Promise<{ companies: number; articles: number; files: number }> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<{ companies: number; articles: number; files: number }>("/admin/import/zip", {
    method: "POST",
    body: form,
  });
}

export async function reseedBackend(): Promise<{ companies: number; articles: number; media: number }> {
  return apiFetch<{ companies: number; articles: number; media: number }>("/admin/reseed", {
    method: "POST",
  });
}

// Local helpers
export function newCompany(partial: Partial<Company>): Company {
  const name = partial.name || "đơn vị mới";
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
