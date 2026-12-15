import StarterKit from "@tiptap/starter-kit";
import { Color } from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TextAlign from "@tiptap/extension-text-align";
import Youtube from "@tiptap/extension-youtube";
import { Node, mergeAttributes } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import { TextStyle } from "@tiptap/extension-text-style";

export const ImageFigure = Image.extend({
  name: "image",
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: "100%", parseHTML: (el: HTMLElement) => el.getAttribute("data-width") || (el as HTMLElement).style.width || "100%", renderHTML: (attrs: any) => ({ "data-width": attrs.width, style: `width:${attrs.width};max-width:100%;height:auto;` }) },
      align: { default: "center", parseHTML: (el: HTMLElement) => el.getAttribute("data-align") || "center", renderHTML: (attrs: any) => ({ "data-align": attrs.align }) },
      caption: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-caption") || "", renderHTML: (attrs: any) => ({ "data-caption": attrs.caption }) },
    };
  },
  renderHTML({ HTMLAttributes }: any) {
    const { caption, align, ...rest } = HTMLAttributes as Record<string, string>;
    const margin = align === "left" ? "0 auto 0 0" : align === "right" ? "0 0 0 auto" : "0 auto";
    const imgStyle = `${rest.style || ""}display:block;margin:${margin};`;
    const figureAttrs = mergeAttributes({ class: "image-figure", style: `text-align:${align || "center"};margin:1rem 0;` });
    const img = ["img", mergeAttributes(rest, { style: imgStyle })];
    if (caption) {
      return ["figure", figureAttrs, img, ["figcaption", { style: "font-size:0.875rem;color:#5f6b7a;margin-top:0.35rem;" }, caption]];
    }
    return ["figure", figureAttrs, img];
  },
});

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML() { return [{ tag: "div.callout" }]; },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { class: "callout" }), 0];
  },
});

export const TextStyleExtended = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontSize: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style.fontSize || null,
        renderHTML: (attributes: any) => attributes.fontSize ? { style: `font-size: ${attributes.fontSize}` } : {},
      },
      fontFamily: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style.fontFamily?.replace(/['"]/g, "") || null,
        renderHTML: (attributes: any) => attributes.fontFamily ? { style: `font-family: ${attributes.fontFamily}` } : {},
      },
    };
  },
});

export function getExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer" } },
      underline: {},
    }),
    TextStyleExtended,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    ImageFigure.configure({ inline: false, allowBase64: false }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    Youtube.configure({ controls: true, nocookie: true, width: 640, height: 360 }),
    Callout,
  ];
}
