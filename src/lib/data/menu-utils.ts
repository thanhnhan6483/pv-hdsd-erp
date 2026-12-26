import type { Article, MenuData, MenuNode, ArticleNode, GroupNode } from "./types";

export interface FlatArticleRef {
  articleId: string;
  slug: string;
  title: string;
  groupTitle: string;
  groupSlug: string;
  groupId: string;
  path: string; // /c/company/group/article
  nodeId: string;
  order: number;
}

export function flattenArticles(menu: MenuData, companySlug: string): FlatArticleRef[] {
  const out: FlatArticleRef[] = [];
  const walk = (nodes: MenuNode[], groupTitle: string, groupSlug: string, groupId: string, parentPath: string) => {
    for (const node of nodes) {
      if (node.hidden) continue;
      if (node.type === "group") {
        walk((node as GroupNode).children || [], node.title, node.slug, node.id, `${parentPath}/${node.slug}`);
      } else if (node.type === "article") {
        const a = node as ArticleNode;
        out.push({
          articleId: a.articleId,
          slug: a.slug,
          title: a.title,
          groupTitle,
          groupSlug,
          groupId,
          path: `/c/${companySlug}${parentPath}/${a.slug}`,
          nodeId: a.id,
          order: a.order,
        });
      }
    }
  };
  for (const node of menu.items) {
    if (node.hidden) continue;
    if (node.type === "group") walk((node as GroupNode).children || [], node.title, node.slug, node.id, `/${node.slug}`);
    // root-level article not expected, but handle
    else if (node.type === "article") {
      const a = node as ArticleNode;
      out.push({ articleId: a.articleId, slug: a.slug, title: a.title, groupTitle: "", groupSlug: "", groupId: "", path: `/c/${companySlug}/${a.slug}`, nodeId: a.id, order: a.order });
    }
  }
  return out;
}

export function findArticleLocation(menu: MenuData, articleSlug: string, segments: string[]) {
  // segments are the full [...segments] after company, e.g. ["mua-hang","tao-don-hang"]
  // last segment is article slug, preceding are group slugs
  if (segments.length === 0) return null;
  const articleSeg = segments[segments.length - 1];
  const groupSegs = segments.slice(0, -1);

  let nodes: MenuNode[] = menu.items;
  let currentGroup: GroupNode | null = null;
  for (const gSlug of groupSegs) {
    const found = nodes.find((n) => n.type === "group" && n.slug === gSlug && !n.hidden) as GroupNode | undefined;
    if (!found) return null;
    currentGroup = found;
    nodes = found.children || [];
  }
  const articleNode = nodes.find((n) => n.type === "article" && n.slug === articleSeg && !n.hidden) as ArticleNode | undefined;
  if (!articleNode) return null;
  return { articleNode, group: currentGroup, groupSegs };
}

export function getBreadcrumbs(
  menu: MenuData,
  companySlug: string,
  companyName: string,
  segments: string[],
  articleTitle: string,
) {
  const crumbs: { label: string; href?: string }[] = [
    { label: companyName, href: `/c/${companySlug}` },
  ];
  let nodes: MenuNode[] = menu.items;
  let acc = `/c/${companySlug}`;
  const groupSegs = segments.slice(0, -1);
  for (const gSlug of groupSegs) {
    const g = nodes.find((n) => n.type === "group" && n.slug === gSlug) as GroupNode | undefined;
    if (!g) break;
    acc += `/${g.slug}`;
    crumbs.push({ label: g.title, href: acc });
    nodes = g.children || [];
  }
  crumbs.push({ label: articleTitle });
  return crumbs;
}

export function getPrevNext(flat: FlatArticleRef[], articleId: string) {
  const idx = flat.findIndex((f) => f.articleId === articleId);
  return {
    prev: idx > 0 ? flat[idx - 1] : null,
    next: idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null,
  };
}

export function getRelated(flat: FlatArticleRef[], articleId: string, groupId: string, limit = 5) {
  return flat.filter((f) => f.groupId === groupId && f.articleId !== articleId).slice(0, limit);
}

export function countMenuGroups(nodes: MenuNode[]): number {
  let c = 0;
  for (const n of nodes) {
    if (n.type === "group") { c += 1; c += countMenuGroups((n as GroupNode).children || []); }
  }
  return c;
}
