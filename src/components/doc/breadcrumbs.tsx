import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="no-print mb-4 flex flex-wrap items-center gap-1 text-[15px] text-[#5f6b7a]">
      {items.map((item, idx) => (
        <span key={idx} className="flex items-center gap-1">
          {idx > 0 && <ChevronRight size={15} className="text-[#9aa5b1]" />}
          {item.href ? (
            <Link href={item.href} className="hover:text-[#1565c0] hover:underline">{item.label}</Link>
          ) : (
            <span className="text-[#333]">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
