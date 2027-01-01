import Link from "next/link";
import { Building2, ArrowRight, BookOpen } from "lucide-react";
import { getCompanies } from "@/lib/data/server";
import { CONTACT } from "@/lib/contact";

export const dynamic = "force-dynamic";

export default async function Home() {
  const companies = (await getCompanies()).filter((c) => c.status === "active");

  return (
    <div className="min-h-screen bg-[#f7f9fb]">
      <header className="border-b border-[#d6dce5] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-pv.png" alt="Phương Việt" className="h-10 w-10 rounded object-contain" />
            <div>
              <div className="text-xl font-semibold leading-tight text-[#1565c0]">TÀI LIỆU HDSD PHẦN MỀM</div>
              <div className="text-sm text-[#5f6b7a]">Hướng dẫn sử dụng phần mềm</div>
            </div>
          </div>
          <Link href="/admin" className="inline-flex items-center gap-2 rounded-md bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] hover:no-underline">Quản trị</Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {companies.map((c) => (
            <Link
              key={c.id}
              href={`/c/${c.slug}`}
              className="group rounded-lg border border-[#d6dce5] bg-white p-5 hover:border-[#9fc2ea] hover:no-underline hover:shadow-sm"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#eef4fb] text-[#1565c0]">
                  {c.logo
                    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.logo} alt={`Logo ${c.name}`} className="h-full w-full object-contain" />
                    : <Building2 size={36} />}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-semibold text-[#1a1a1a] group-hover:text-[#1565c0]">{c.name}</h2>
                  <p className="mt-1 text-[15px] leading-7 text-[#5f6b7a]">{c.description}</p>
                  <div className="mt-4 inline-flex items-center gap-1 text-[15px] font-medium text-[#1565c0]">
                    <BookOpen size={16} />
                    Xem tài liệu
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {companies.length === 0 && (
          <div className="mt-10 rounded-lg border border-dashed border-[#d6dce5] bg-white p-10 text-center text-[17px] text-[#5f6b7a]">
            Chưa có đơn vị nào. Vào <Link href="/admin/companies" className="text-[#1565c0] underline">Quản trị</Link> để thêm đơn vị.
          </div>
        )}
      </main>

      <footer className="border-t border-[#d6dce5] bg-white px-6 py-5">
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
