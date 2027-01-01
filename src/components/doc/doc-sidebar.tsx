"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FileText, FolderOpen, Home, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import type { MenuNode, GroupNode, ArticleNode } from "@/lib/data/types";
import { flattenArticles } from "@/lib/data/menu-utils";
import type { MenuData } from "@/lib/data/types";

export function DocSidebar({
  companySlug,
  companyName,
  companyLogo,
  menu,
  mobileDrawer = false,
  onMobileClose,
}: {
  companySlug: string;
  companyName: string;
  companyLogo?: string;
  menu: MenuData;
  mobileDrawer?: boolean;
  onMobileClose?: () => void;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const flat = useMemo(() => flattenArticles(menu, companySlug), [menu, companySlug]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return flat.filter((a) => a.title.toLowerCase().includes(q) || a.groupTitle.toLowerCase().includes(q)).slice(0, 12);
  }, [flat, query]);

  const hrefForNode = (node: MenuNode, parentPath = ""): string | null => {
    if (node.type === "toc") return `/c/${companySlug}`;
    if (node.type === "article") return `/c/${companySlug}${parentPath}/${node.slug}`;
    if (node.type === "group") {
      const base = `${parentPath}/${node.slug}`;
      for (const c of ((node as GroupNode).children || []).filter((x) => !x.hidden)) {
        const h = hrefForNode(c, base);
        if (h) return h;
      }
      return null;
    }
    return null;
  };

  const logoSrc = companyLogo || "/logo-pv.png";

  return (
    <aside className={`no-print shrink-0 border-r border-[#d6dce5] bg-[#fafbfc] ${mobileDrawer ? "flex h-full w-full flex-col overflow-y-auto" : `${collapsed ? "w-[100px]" : "w-[25%] min-w-[240px]"} flex flex-col overflow-hidden transition-none`}`}>
      <div className="flex h-14 items-center justify-between border-b border-[#d6dce5] px-3">
        {(!collapsed || mobileDrawer) ? (
          <Link href={`/c/${companySlug}`} className="flex min-w-0 items-center gap-2 hover:no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} alt="Logo đơn vị" className="h-9 w-9 shrink-0 rounded object-contain" />
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold leading-tight text-[#1565c0]">TÀI LIỆU HƯỚNG DẪN SỬ DỤNG PHẦN MỀM</div>
              <div className="truncate text-xs leading-tight text-[#5f6b7a]">{companyName}</div>
            </div>
          </Link>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={logoSrc} alt="Logo đơn vị" className="h-9 w-9 shrink-0 rounded object-contain" />
        )}
        {mobileDrawer ? (
          <button type="button" onClick={onMobileClose} className="ml-auto rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6]" aria-label="Đóng menu">
            <X size={20} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="ml-auto rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]"
            aria-label={collapsed ? "Mở menu" : "Thu gọn menu"}
            title={collapsed ? "Mở menu" : "Thu gọn menu"}
          >
            {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
          </button>
        )}
      </div>

      {(!collapsed || mobileDrawer) && (
        <>
          <div className="border-b border-[#d6dce5] p-3">
            <div className="relative">
              <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7a8694]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm bài viết..."
                className="w-full rounded border border-[#d6dce5] bg-white py-2 pl-9 pr-8 text-[15px] text-[#333] outline-none focus:border-[#1565c0]"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7a8694] hover:text-[#333]">
                  <X size={15} />
                </button>
              )}
            </div>
            {query.trim() && (
              <div className="mt-2 max-h-64 overflow-auto rounded border border-[#d6dce5] bg-white">
                {results.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-[#5f6b7a]">Không tìm thấy kết quả.</div>
                ) : (
                  results.map((r) => (
                    <Link
                      key={r.nodeId}
                      href={r.path}
                      onClick={() => setQuery("")}
                      className="block border-b border-[#eef2f6] px-3 py-2 text-[15px] last:border-b-0 hover:bg-[#f3f8fd] hover:no-underline"
                    >
                      <div className="text-[#333]">{r.title}</div>
                      {r.groupTitle && <div className="text-xs text-[#5f6b7a]">{r.groupTitle}</div>}
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>

          <nav className="flex-1 overflow-y-auto px-2 py-3 text-[15px]">
            {menu.items.filter((n) => !n.hidden).map((node) => (
              <MenuItem key={node.id} node={node} companySlug={companySlug} pathname={pathname} depth={0} />
            ))}
          </nav>
        </>
      )}

      {collapsed && !mobileDrawer && (
        <nav className="flex flex-1 flex-col items-center gap-1 overflow-y-auto py-3">
          {menu.items.filter((n) => !n.hidden).map((node) => (
            <CollapsedNode key={node.id} node={node} companySlug={companySlug} pathname={pathname} parentPath="" hrefForNode={hrefForNode} />
          ))}
        </nav>
      )}
    </aside>
  );
}

function CollapsedNode({ node, companySlug, pathname, parentPath, hrefForNode }: { node: MenuNode; companySlug: string; pathname: string; parentPath: string; hrefForNode: (node: MenuNode, parentPath?: string) => string | null }) {
  if (node.type === "toc") {
    const href = `/c/${companySlug}`;
    const active = pathname === href;
    return (
      <Link href={href} title={node.title} className={`rounded p-2 ${active ? "bg-[#e8f1fb] text-[#1565c0]" : "text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]"}`}>
        <Home size={20} />
      </Link>
    );
  }
  if (node.type === "group") {
    const g = node as GroupNode;
    const base = `${parentPath}/${g.slug}`;
    const groupHref = hrefForNode(g, parentPath);
    const active = pathname.startsWith(`/c/${companySlug}${base}`);
    return (
      <div className="flex flex-col items-center gap-1">
        {groupHref ? (
          <Link href={groupHref} title={g.title} className={`rounded p-2 ${active ? "bg-[#e8f1fb] text-[#1565c0]" : "text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]"}`}>
            <FolderOpen size={20} />
          </Link>
        ) : (
          <span title={g.title} className="rounded p-2 text-[#9aa5b1]"><FolderOpen size={20} /></span>
        )}
        {(g.children || []).filter((c) => !c.hidden).map((child) => (
          <CollapsedNode key={child.id} node={child} companySlug={companySlug} pathname={pathname} parentPath={base} hrefForNode={hrefForNode} />
        ))}
      </div>
    );
  }
  if (node.type === "article") {
    const a = node as ArticleNode;
    const href = `/c/${companySlug}${parentPath}/${a.slug}`;
    const active = pathname === href;
    return (
      <Link href={href} title={a.title} className={`rounded p-2 ${active ? "bg-[#e8f1fb] text-[#1565c0]" : "text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]"}`}>
        <FileText size={20} />
      </Link>
    );
  }
  return null;
}

function MenuItem({ node, companySlug, pathname, depth }: { node: MenuNode; companySlug: string; pathname: string; depth: number }) {
  if (node.type === "toc") {
    const href = `/c/${companySlug}`;
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={`mb-0.5 flex items-center gap-2 rounded px-2 py-2 hover:no-underline ${active ? "bg-[#e8f1fb] font-medium text-[#1565c0]" : "text-[#333] hover:bg-[#eef2f6]"}`}
        style={{ paddingLeft: `${8 + depth * 12}px` }}
      >
        <Home size={17} className="shrink-0" />
        <span className="truncate">{node.title}</span>
      </Link>
    );
  }

  if (node.type === "group") {
    return <GroupItem node={node as GroupNode} companySlug={companySlug} pathname={pathname} depth={depth} />;
  }

  if (node.type === "article") {
    const a = node as ArticleNode;
    const href = `/c/${companySlug}/${a.slug}`;
    const active = pathname === href;
    return (
      <Link href={href} className={`mb-0.5 flex items-center gap-2 rounded px-2 py-2 hover:no-underline ${active ? "bg-[#e8f1fb] font-medium text-[#1565c0]" : "text-[#333] hover:bg-[#eef2f6]"}`} style={{ paddingLeft: `${8 + depth * 12}px` }}>
        <FileText size={17} className="shrink-0" />
        <span className="truncate">{a.title}</span>
      </Link>
    );
  }
  return null;
}

function GroupItem({ node, companySlug, pathname, depth }: { node: GroupNode; companySlug: string; pathname: string; depth: number }) {
  const base = `/c/${companySlug}/${node.slug}`;
  const hasActive = pathname === base || pathname.startsWith(base + "/");
  const [open, setOpen] = useState(hasActive || depth === 0);
  const isOpen = open || hasActive;

  return (
    <div className="mb-0.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-[#eef2f6] ${hasActive ? "font-medium text-[#1565c0]" : "text-[#333]"}`}
        style={{ paddingLeft: `${8 + depth * 12}px` }}
      >
        {isOpen ? <ChevronDown size={16} className="shrink-0 text-[#5f6b7a]" /> : <ChevronRight size={16} className="shrink-0 text-[#5f6b7a]" />}
        <FolderOpen size={17} className="shrink-0" />
        <span className="truncate">{node.title}</span>
      </button>
      {isOpen && node.children && node.children.length > 0 && (
        <div className="mt-0.5">
          {node.children.filter((c) => !c.hidden).map((child) => (
            <ChildNode key={child.id} node={child} companySlug={companySlug} pathname={pathname} depth={depth + 1} parentPath={`/${node.slug}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function ChildNode({ node, companySlug, pathname, depth, parentPath }: { node: MenuNode; companySlug: string; pathname: string; depth: number; parentPath: string }) {
  if (node.type === "group") {
    const nested = node as GroupNode;
    return <NestedGroupItem node={nested} companySlug={companySlug} pathname={pathname} depth={depth} parentPath={parentPath} />;
  }
  if (node.type === "article") {
    const a = node as ArticleNode;
    const href = `/c/${companySlug}${parentPath}/${a.slug}`;
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={`mb-0.5 flex items-center gap-2 rounded px-2 py-2 hover:no-underline ${active ? "bg-[#e8f1fb] font-medium text-[#1565c0]" : "text-[#444] hover:bg-[#eef2f6]"}`}
        style={{ paddingLeft: `${8 + depth * 12 + 8}px` }}
      >
        <FileText size={16} className="shrink-0" />
        <span className="truncate">{a.title}</span>
      </Link>
    );
  }
  return null;
}

function NestedGroupItem({ node, companySlug, pathname, depth, parentPath }: { node: GroupNode; companySlug: string; pathname: string; depth: number; parentPath: string }) {
  const base = `/c/${companySlug}${parentPath}/${node.slug}`;
  const hasActive = pathname === base || pathname.startsWith(base + "/");
  const [open, setOpen] = useState(hasActive);
  const isOpen = open || hasActive;
  return (
    <div className="mb-0.5">
      <button type="button" onClick={() => setOpen((v) => !v)} className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-[#eef2f6] ${hasActive ? "font-medium text-[#1565c0]" : "text-[#333]"}`} style={{ paddingLeft: `${8 + depth * 12}px` }}>
        {isOpen ? <ChevronDown size={16} className="shrink-0 text-[#7a8694]" /> : <ChevronRight size={16} className="shrink-0 text-[#7a8694]" />}
        <FolderOpen size={17} className="shrink-0" />
        <span className="truncate">{node.title}</span>
      </button>
      {isOpen && node.children && (
        <div className="mt-0.5">
          {node.children.filter((c) => !c.hidden).map((child) => (
            <ChildNode key={child.id} node={child} companySlug={companySlug} pathname={pathname} depth={depth + 1} parentPath={`${parentPath}/${node.slug}`} />
          ))}
        </div>
      )}
    </div>
  );
}
