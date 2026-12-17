import "server-only";
import { cache } from "react";
import { getLaravelApiUrl } from "@/lib/auth";
import type { Article, Company, MenuData } from "./types";

interface PublicCompanyBundle {
  company: Company;
  menu: MenuData;
  articles: Article[];
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (e) {
    console.error("Laravel API fetch error:", url, e);
    return null;
  }
}

const getCompanyBundleCached = cache(async (slug: string): Promise<PublicCompanyBundle | null> => {
  return fetchJson<PublicCompanyBundle>(
    `${getLaravelApiUrl()}/api/public/companies/${encodeURIComponent(slug)}`,
  );
});

export const getCompanies = cache(async (): Promise<Company[]> => {
  const data = await fetchJson<{ companies: Company[] }>(`${getLaravelApiUrl()}/api/public/companies`);
  return (data?.companies || []).sort((a, b) => a.order - b.order);
});

export async function getCompanyBySlug(slug: string): Promise<Company | undefined> {
  const bundle = await getCompanyBundleCached(slug);
  return bundle?.company;
}

export async function getCompanyBundleBySlug(slug: string): Promise<PublicCompanyBundle | null> {
  return getCompanyBundleCached(slug);
}

export async function getMenu(companySlugOrId: string): Promise<MenuData> {
  const bundle = await getCompanyBundleCached(companySlugOrId);
  if (bundle?.menu) return bundle.menu;
  return { companyId: companySlugOrId, items: [] };
}

export async function getArticles(companySlugOrId: string): Promise<Article[]> {
  const bundle = await getCompanyBundleCached(companySlugOrId);
  return bundle?.articles || [];
}

export async function getAllCompanySlugs(): Promise<string[]> {
  const companies = await getCompanies();
  return companies.filter((c) => c.status === "active").map((c) => c.slug);
}
