import { getCompanies, getMenu, getArticles } from "@/lib/data/server";
import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  const companies = await getCompanies();
  const menus = [] as Awaited<ReturnType<typeof getMenu>>[];
  const articles = [] as Awaited<ReturnType<typeof getArticles>>[number][];
  for (const c of companies) {
    try { menus.push(await getMenu(c.id)); } catch { /* ignore */ }
    try { const a = await getArticles(c.id); articles.push(...a); } catch { /* ignore */ }
  }
  return NextResponse.json({ companies, menus, articles });
}
