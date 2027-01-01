import "server-only";
import { cache } from "react";
import { readCompanies, readCompanyArticles, readCompanyMenu } from "@/lib/local-store";
import type { Article, Company, MenuData } from "./types";

interface PublicCompanyBundle {
  company: Company;
  menu: MenuData;
  articles: Article[];
}

async function findCompany(idOrSlug: string): Promise<Company | undefined> {
  const companies = await readCompanies();
  return companies.find((company) => company.id === idOrSlug || company.slug === idOrSlug);
}

const getCompanyBundleCached = cache(async (slug: string): Promise<PublicCompanyBundle | null> => {
  const company = await findCompany(slug);
  if (!company || company.status !== "active") return null;
  const [menu, articles] = await Promise.all([
    readCompanyMenu(company.id),
    readCompanyArticles(company.id),
  ]);
  return {
    company,
    menu: menu ?? { companyId: company.id, items: [] },
    articles,
  };
});

export const getCompanies = cache(async (): Promise<Company[]> => readCompanies());

export async function getCompanyBySlug(slug: string): Promise<Company | undefined> {
  const company = await findCompany(slug);
  return company?.status === "active" ? company : undefined;
}

export async function getCompanyBundleBySlug(slug: string): Promise<PublicCompanyBundle | null> {
  return getCompanyBundleCached(slug);
}

export async function getMenu(companySlugOrId: string): Promise<MenuData> {
  const company = await findCompany(companySlugOrId);
  if (!company) return { companyId: companySlugOrId, items: [] };
  return (await readCompanyMenu(company.id)) ?? { companyId: company.id, items: [] };
}

export async function getArticles(companySlugOrId: string): Promise<Article[]> {
  const company = await findCompany(companySlugOrId);
  return company ? readCompanyArticles(company.id) : [];
}

export async function getAllCompanySlugs(): Promise<string[]> {
  const companies = await getCompanies();
  return companies.filter((company) => company.status === "active").map((company) => company.slug);
}
