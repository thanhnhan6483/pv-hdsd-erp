import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { FlatArticleRef } from "@/lib/data/menu-utils";

export function PrevNext({ prev, next }: { prev: FlatArticleRef | null; next: FlatArticleRef | null }) {
  if (!prev && !next) return null;
  return (
    <div className="no-print flex shrink-0 items-center gap-3 text-[15px]">
      {prev && (
        <Link href={prev.path} className="inline-flex items-center gap-1 text-[#1565c0] hover:underline" title={prev.title}>
          <ChevronLeft size={16} />
          <span className="max-w-[260px] truncate">{prev.title}</span>
        </Link>
      )}
      {prev && next && <span className="text-[#d0d7de]">|</span>}
      {next && (
        <Link href={next.path} className="inline-flex items-center gap-1 text-[#1565c0] hover:underline" title={next.title}>
          <span className="max-w-[260px] truncate">{next.title}</span>
          <ChevronRight size={16} />
        </Link>
      )}
    </div>
  );
}
