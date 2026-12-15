import type { TocItem } from "@/lib/editor/render";

export function Toc({ items }: { items: TocItem[] }) {
  if (items.length < 2) return null;
  return (
    <aside className="no-print hidden w-[220px] shrink-0 xl:block">
      <div className="sticky top-6">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5f6b7a]">Trong bài này</div>
        <ul className="space-y-1 border-l border-[#d6dce5]">
          {items.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={`block border-l-2 py-1 text-[13px] leading-5 hover:text-[#1565c0] hover:no-underline ${item.level === 3 ? "pl-5 -ml-px border-transparent text-[#5f6b7a]" : "pl-3 -ml-px border-transparent text-[#444]"}`}
              >
                {item.text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
