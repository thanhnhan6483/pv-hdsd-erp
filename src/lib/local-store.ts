import "server-only";
import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Article, Company, MenuData } from "@/lib/data/types";

export interface LocalSnapshot {
  companies: Company[];
  menus: Record<string, MenuData>;
  articles: Record<string, Article[]>;
}

export class LocalStoreError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "LocalStoreError";
  }
}

const dataRoot = path.join(process.cwd(), "data");
const localRoot = path.join(dataRoot, "local");
const uploadsRoot = path.join(process.cwd(), "public", "uploads");
const settingsPath = path.join(localRoot, "settings.json");

export interface AppSettings {
  maxUploadMb: number; // max size per file (MB)
  autoPruneMedia: boolean; // remove unused media when saving/deleting an article
  allowedAttachmentExt: string; // comma-separated extensions; empty = allow all
}

export const DEFAULT_SETTINGS: AppSettings = {
  maxUploadMb: 20,
  autoPruneMedia: true,
  allowedAttachmentExt: "pdf,doc,docx,xls,xlsx,ppt,pptx,zip,rar,7z,txt,csv,rtf,jpg,jpeg,png,gif,webp",
};

export function sanitizeSettings(value: Partial<AppSettings> | null | undefined): AppSettings {
  const maxUploadMb = Number(value?.maxUploadMb);
  return {
    maxUploadMb: Number.isFinite(maxUploadMb) && maxUploadMb > 0
      ? Math.min(500, Math.max(1, Math.round(maxUploadMb)))
      : DEFAULT_SETTINGS.maxUploadMb,
    autoPruneMedia: typeof value?.autoPruneMedia === "boolean"
      ? value.autoPruneMedia
      : DEFAULT_SETTINGS.autoPruneMedia,
    allowedAttachmentExt: typeof value?.allowedAttachmentExt === "string"
      ? value.allowedAttachmentExt
      : DEFAULT_SETTINGS.allowedAttachmentExt,
  };
}

let writeQueue = Promise.resolve();

export async function withLocalStoreLock<T>(operation: () => Promise<T>): Promise<T> {
  const previous = writeQueue;
  let release!: () => void;
  writeQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await operation();
  } finally {
    release();
  }
}

function safeId(id: string): string {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(id)) {
    throw new LocalStoreError("Mã dữ liệu không hợp lệ.");
  }
  return id;
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf8")) as T;
}

async function readWithSeed<T>(localPath: string, seedPath: string, fallback: T): Promise<T> {
  try {
    return await readJson<T>(localPath);
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }
  try {
    return await readJson<T>(seedPath);
  } catch (error) {
    if (!isMissingFile(error)) throw error;
    return fallback;
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
}

export async function readCompanies(): Promise<Company[]> {
  const data = await readWithSeed<{ companies: Company[] }>(
    path.join(localRoot, "companies.json"),
    path.join(dataRoot, "companies.json"),
    { companies: [] },
  );
  return [...data.companies].sort((a, b) => a.order - b.order);
}

export async function writeCompanies(companies: Company[]): Promise<void> {
  await writeJson(path.join(localRoot, "companies.json"), { companies });
}

export async function readCompanyMenu(companyId: string): Promise<MenuData | null> {
  const id = safeId(companyId);
  return readWithSeed<MenuData | null>(
    path.join(localRoot, "companies", id, "menu.json"),
    path.join(dataRoot, "companies", id, "menu.json"),
    null,
  );
}

export async function writeCompanyMenu(menu: MenuData): Promise<void> {
  const id = safeId(menu.companyId);
  await writeJson(path.join(localRoot, "companies", id, "menu.json"), menu);
}

export async function readCompanyArticles(companyId: string): Promise<Article[]> {
  const id = safeId(companyId);
  const data = await readWithSeed<{ articles: Article[] }>(
    path.join(localRoot, "companies", id, "articles.json"),
    path.join(dataRoot, "companies", id, "articles.json"),
    { articles: [] },
  );
  return data.articles;
}

export async function writeCompanyArticles(companyId: string, articles: Article[]): Promise<void> {
  const id = safeId(companyId);
  await writeJson(path.join(localRoot, "companies", id, "articles.json"), { articles });
}

export async function readAllArticles(): Promise<Article[]> {
  const companies = await readCompanies();
  const lists = await Promise.all(companies.map((company) => readCompanyArticles(company.id)));
  return lists.flat();
}

export async function readSnapshot(): Promise<LocalSnapshot> {
  const companies = await readCompanies();
  const entries = await Promise.all(
    companies.map(async (company) => {
      const [menu, articles] = await Promise.all([
        readCompanyMenu(company.id),
        readCompanyArticles(company.id),
      ]);
      return [company.id, menu, articles] as const;
    }),
  );
  const menus: Record<string, MenuData> = {};
  const articles: Record<string, Article[]> = {};
  for (const [id, menu, companyArticles] of entries) {
    if (menu) menus[id] = menu;
    articles[id] = companyArticles;
  }
  return { companies, menus, articles };
}

export async function writeSnapshot(snapshot: LocalSnapshot): Promise<void> {
  await writeCompanies(snapshot.companies);
  for (const company of snapshot.companies) {
    await writeCompanyMenu(snapshot.menus[company.id] ?? { companyId: company.id, items: [] });
    await writeCompanyArticles(company.id, snapshot.articles[company.id] ?? []);
  }
}

export async function resetLocalData(): Promise<void> {
  await rm(localRoot, { recursive: true, force: true });
}

export async function removeLocalCompanyData(companyId: string): Promise<void> {
  const id = safeId(companyId);
  await rm(path.join(localRoot, "companies", id), { recursive: true, force: true });
}

async function readUploadManifest(): Promise<string[]> {
  try {
    return await readJson<string[]>(path.join(localRoot, "uploads.json"));
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
}

export async function markLocalUpload(publicPath: string): Promise<void> {
  getSafeUploadPath(publicPath);
  const paths = await readUploadManifest();
  if (!paths.includes(publicPath)) {
    await writeJson(path.join(localRoot, "uploads.json"), [...paths, publicPath]);
  }
}

export async function removeLocalUpload(publicPath: string): Promise<boolean> {
  const paths = await readUploadManifest();
  if (!paths.includes(publicPath)) return false;
  await rm(getSafeUploadPath(publicPath), { force: true });
  await writeJson(path.join(localRoot, "uploads.json"), paths.filter((item) => item !== publicPath));
  return true;
}

export async function removeLocalUploadsByCompany(companyId: string): Promise<void> {
  const id = safeId(companyId);
  const paths = await readUploadManifest();
  for (const publicPath of paths.filter((item) => item.startsWith(`/uploads/${id}/`))) {
    await removeLocalUpload(publicPath);
  }
}

export function getUploadsRoot(): string {
  return uploadsRoot;
}

export function getSafeUploadPath(publicPath: string): string {
  if (!publicPath.startsWith("/uploads/") || publicPath.includes("\\") || publicPath.includes("\0")) {
    throw new LocalStoreError("Đường dẫn file không hợp lệ.");
  }
  const segments = publicPath.slice("/uploads/".length).split("/");
  if (segments.length < 2 || segments.some((segment) => !/^[A-Za-z0-9_.-]+$/.test(segment) || segment === "." || segment === "..")) {
    throw new LocalStoreError("Đường dẫn file không hợp lệ.");
  }
  const filePath = path.resolve(uploadsRoot, ...segments);
  if (!filePath.startsWith(`${uploadsRoot}${path.sep}`)) {
    throw new LocalStoreError("Đường dẫn file không hợp lệ.");
  }
  return filePath;
}

export async function uploadExists(publicPath: string): Promise<boolean> {
  try {
    await access(getSafeUploadPath(publicPath));
    return true;
  } catch (error) {
    if (isMissingFile(error)) return false;
    throw error;
  }
}

export async function readSettings(): Promise<AppSettings> {
  const data = await readWithSeed<Partial<AppSettings>>(settingsPath, path.join(dataRoot, "settings.json"), {});
  return sanitizeSettings(data);
}

export async function writeSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const clean = sanitizeSettings(settings);
  await writeJson(settingsPath, clean);
  return clean;
}
