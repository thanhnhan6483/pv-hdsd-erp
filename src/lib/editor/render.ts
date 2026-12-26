import { generateHTML } from "@tiptap/html";
import { getExtensions } from "./extensions";
import { sanitizeTiptapContent } from "./sanitize";

export function renderContentToHtml(content: Record<string, unknown> | null | undefined): string {
  if (!content || typeof content !== "object" || !("type" in content)) {
    return "<p>Nội dung đang được cập nhật.</p>";
  }
  try {
    const safe = sanitizeTiptapContent(content);
    return generateHTML(safe as any, getExtensions() as any);
  } catch (e) {
    console.error("renderContentToHtml error", e);
    return "<p>Không thể hiển thị nội dung bài viết.</p>";
  }
}

export interface TocItem { id: string; text: string; level: number; }

export function extractToc(content: Record<string, unknown> | null | undefined): TocItem[] {
  const items: TocItem[] = [];
  if (!content || typeof content !== "object") return items;
  const walk = (node: any) => {
    if (!node) return;
    if (node.type === "heading" && (node.attrs?.level === 2 || node.attrs?.level === 3)) {
      const text = (node.content || []).map((c: any) => c.text || "").join("").trim();
      if (text) {
        const id = slugifyId(text);
        items.push({ id, text, level: node.attrs.level });
      }
    }
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  walk(content);
  const seen = new Map<string, number>();
  for (const item of items) {
    const n = (seen.get(item.id) || 0) + 1;
    seen.set(item.id, n);
    if (n > 1) item.id = `${item.id}-${n}`;
  }
  return items;
}

export function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-") || "section";
}

export function addHeadingIds(html: string, toc: TocItem[]): string {
  let i = 0;
  return html.replace(/<(h[23])(\s[^>]*)?>/g, (match, tag, attrs) => {
    const item = toc[i];
    if (item) {
      i++;
      if (attrs && /\sid=/.test(attrs)) return match;
      return `<${tag} id="${item.id}"${attrs || ""}>`;
    }
    return match;
  });
}
