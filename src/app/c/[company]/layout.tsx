import { notFound } from "next/navigation";
import { DocSidebar } from "@/components/doc/doc-sidebar";
import { getCompanyBundleBySlug } from "@/lib/data/server";
import type { MenuData } from "@/lib/data/types";
import { CompanyLayoutClient } from "@/components/doc/company-layout-client";

export const dynamic = "force-dynamic";

export default async function CompanyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ company: string }>;
}) {
  const { company: companySlug } = await params;
  const bundle = await getCompanyBundleBySlug(companySlug);
  if (!bundle) notFound();
  const { company, menu } = bundle;

  return (
    <CompanyLayoutClient
      companySlug={company.slug}
      companyName={company.name}
      companyLogo={company.logo || undefined}
      menu={menu}
    >
      {children}
    </CompanyLayoutClient>
  );
}
