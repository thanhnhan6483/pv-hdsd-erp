"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { DocSidebar } from "@/components/doc/doc-sidebar";
import type { MenuData } from "@/lib/data/types";

export function CompanyLayoutClient({
  companySlug,
  companyName,
  companyLogo,
  menu,
  children,
}: {
  companySlug: string;
  companyName: string;
  companyLogo?: string;
  menu: MenuData;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Đóng drawer khi chuyển trang
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Khoá scroll body khi drawer mở
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white">
      {/* Mobile top bar */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#d6dce5] bg-white px-4 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6]"
          aria-label="Mở menu"
        >
          <Menu size={22} />
        </button>
        <div className="flex min-w-0 items-center gap-2">
          {companyLogo
            /* eslint-disable-next-line @next/next/no-img-element */
            ? <img src={companyLogo} alt={companyName} className="h-7 w-7 rounded object-contain" />
            : null}
          <span className="truncate text-sm font-semibold text-[#1565c0]">{companyName}</span>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar desktop: luôn hiện */}
        <div className="hidden md:contents">
          <DocSidebar
            companySlug={companySlug}
            companyName={companyName}
            companyLogo={companyLogo}
            menu={menu}
          />
        </div>

        {/* Sidebar mobile: drawer overlay */}
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40 bg-black/40 md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            {/* Drawer */}
            <div className="fixed inset-y-0 left-0 z-50 flex w-[85vw] max-w-[320px] flex-col bg-white shadow-xl md:hidden">
              <DocSidebar
                companySlug={companySlug}
                companyName={companyName}
                companyLogo={companyLogo}
                menu={menu}
                mobileDrawer
                onMobileClose={() => setMobileOpen(false)}
              />
            </div>
          </>
        )}

        <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
