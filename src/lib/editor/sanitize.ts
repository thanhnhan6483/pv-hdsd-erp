export const DEFAULT_TIPTAP_DOC: Record<string, unknown> = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const BLOCK_PLUS_TYPES = new Set([
  "doc",
  "blockquote",
  "callout",
  "listItem",
  "tableCell",
  "tableHeader",
]);

function sanitizeNode(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    return null;
  }

  const raw = node as Record<string, unknown>;
  const type = raw.type;
  if (typeof type !== "string" || type.length === 0) {
    return null;
  }

  if (type === "text") {
    let text = raw.text;
    // Recover whitespace text nodes previously corrupted to null by Laravel ConvertEmptyStringsToNull.
    if (text === null) {
      text = " ";
    }
    if (typeof text !== "string" || text.length === 0) {
      return null;
    }

    const out: Record<string, unknown> = { ...raw, text };
    if ("marks" in out) {
      if (Array.isArray(out.marks)) {
        const validMarks = out.marks.filter(
          (m): m is Record<string, unknown> =>
            !!m && typeof m === "object" && !Array.isArray(m) && typeof (m as Record<string, unknown>).type === "string" && ((m as Record<string, unknown>).type as string).length > 0,
        );
        if (validMarks.length > 0) {
          out.marks = validMarks;
        } else {
          delete out.marks;
        }
      } else {
        delete out.marks;
      }
    }
    return out;
  }

  const out: Record<string, unknown> = { ...raw };

  if (type === "image" && out.attrs && typeof out.attrs === "object" && !Array.isArray(out.attrs)) {
    const attrs = { ...(out.attrs as Record<string, unknown>) };
    if ("caption" in attrs && attrs.caption === null) attrs.caption = "";
    if ("align" in attrs && (attrs.align === null || attrs.align === "")) attrs.align = "center";
    if ("width" in attrs && (attrs.width === null || attrs.width === "")) attrs.width = "100%";
    out.attrs = attrs;
  }

  if ("content" in out) {
    if (Array.isArray(out.content)) {
      const children = out.content
        .map(sanitizeNode)
        .filter((child): child is Record<string, unknown> => child !== null);

      if (children.length > 0) {
        out.content = children;
      } else if (BLOCK_PLUS_TYPES.has(type)) {
        out.content = [{ type: "paragraph" }];
      } else {
        delete out.content;
      }
    } else if (BLOCK_PLUS_TYPES.has(type)) {
      out.content = [{ type: "paragraph" }];
    } else {
      delete out.content;
    }
  } else if (BLOCK_PLUS_TYPES.has(type)) {
    out.content = [{ type: "paragraph" }];
  }

  return out;
}

export function sanitizeTiptapContent(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return DEFAULT_TIPTAP_DOC;
  }
  const raw = input as Record<string, unknown>;
  if (raw.type !== "doc") {
    return DEFAULT_TIPTAP_DOC;
  }

  const clean = sanitizeNode(raw);
  if (!clean || clean.type !== "doc") {
    return DEFAULT_TIPTAP_DOC;
  }

  if (!Array.isArray(clean.content) || clean.content.length === 0) {
    clean.content = [{ type: "paragraph" }];
  }

  return clean;
}
