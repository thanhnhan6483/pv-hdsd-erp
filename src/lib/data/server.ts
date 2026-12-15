import "server-only";
import fs from "fs/promises";
import path from "path";
import type { Article, ArticlesFile, CompaniesFile, Company, MenuData } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");

async function readJson<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, "utf-8");
  return JSON.parse(raw) as T;
}

export async function getCompanies(): Promise<Company[]> {
  const file = await readJson<CompaniesFile>(path.join(DATA_DIR, "companies.json"));
  return file.companies.sort((a, b) => a.order - b.order);
}

export async function getCompanyBySlug(slug: string): Promise<Company | undefined> {
  const companies = await getCompanies();
  return companies.find((c) => c.slug === slug && c.status === "active");
}

export async function getCompanyBySlugAny(slug: string): Promise<Company | undefined> {
  const companies = await getCompanies();
  return companies.find((c) => c.slug === slug);
}

export async function getMenu(companyId: string): Promise<MenuData> {
  return readJson<MenuData>(path.join(DATA_DIR, "companies", companyId, "menu.json"));
}

export async function getArticles(companyId: string): Promise<Article[]> {
  const file = await readJson<ArticlesFile>(path.join(DATA_DIR, "companies", companyId, "articles.json"));
  return file.articles;
}

export async function getArticleBySlug(
  companyId: string,
  slug: string,
): Promise<Article | undefined> {
  const articles = await getArticles(companyId);
  return articles.find((a) => a.slug === slug);
}

export async function getPublishedArticleBySlug(
  companyId: string,
  slug: string,
): Promise<Article | undefined> {
  const articles = await getArticles(companyId);
  return articles.find((a) => a.slug === slug && a.status === "published");
}

export async function getAllCompanySlugs(): Promise<string[]> {
  const companies = await getCompanies();
  return companies.filter((c) => c.status === "active").map((c) => c.slug);
}
