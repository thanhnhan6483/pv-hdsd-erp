import Link from "next/link";
import { FileText } from "lucide-react";
import type { FlatArticleRef } from "@/lib/data/menu-utils";

export function RelatedArticles({ items }: { items: FlatArticleRef[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
      <span className="text-[#7a8694]">Liên quan:</span>
      {items.map((item) => (
        <Link key={item.nodeId} href={item.path} className="inline-flex items-center gap-1 text-[#1565c0] hover:underline">
          <FileText size={13} className="text-[#9aa5b1]" />
          {item.title}
        </Link>
      ))}
    </div>
  );
}
