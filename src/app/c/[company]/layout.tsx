import { notFound } from "next/navigation";
import { DocSidebar } from "@/components/doc/doc-sidebar";
import { getAllCompanySlugs, getCompanyBySlug, getMenu } from "@/lib/data/server";
import { CONTACT } from "@/lib/contact";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const slugs = await getAllCompanySlugs();
  return slugs.map((company) => ({ company }));
}

export default async function CompanyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ company: string }>;
}) {
  const { company: companySlug } = await params;
  const company = await getCompanyBySlug(companySlug);
  if (!company) notFound();
  const menu = await getMenu(company.id);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="flex flex-1">
        <DocSidebar companySlug={company.slug} companyName={company.name} menu={menu} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <footer className="no-print border-t border-[#d6dce5] bg-white px-6 py-5">
        <div className="mx-auto max-w-6xl text-center text-[14px] leading-6 text-[#5f6b7a]">
          <div className="font-medium text-[#333]">{CONTACT.company}</div>
          <div>{CONTACT.address}</div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>Email: <a href={`mailto:${CONTACT.email}`} className="text-[#1565c0] hover:underline">{CONTACT.email}</a></span>
            <span>Website: <a href={`https://${CONTACT.website}`} target="_blank" rel="noopener noreferrer" className="text-[#1565c0] hover:underline">{CONTACT.website}</a></span>
            <span>Hotline/Zalo: <a href={`tel:${CONTACT.hotline}`} className="text-[#1565c0] hover:underline">{CONTACT.hotline}</a></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
