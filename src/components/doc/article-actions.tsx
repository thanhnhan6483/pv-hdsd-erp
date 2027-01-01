"use client";

import { Printer, Link2, Check, Download, Loader2 } from "lucide-react";
import { useState } from "react";

export function ArticleActions({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  const buildClone = (): HTMLElement | null => {
    const mainEl = document.querySelector("main") as HTMLElement | null;
    if (!mainEl) return null;
    const clone = mainEl.cloneNode(true) as HTMLElement;
    clone.style.cssText = "height:auto;overflow:visible;display:block;width:100%;";
    clone.querySelectorAll<HTMLElement>("*").forEach((el) => {
      const cs = getComputedStyle(el);
      if (["hidden", "auto", "scroll"].includes(cs.overflow)) el.style.overflow = "visible";
      if (["hidden", "auto", "scroll"].includes(cs.overflowY)) el.style.overflowY = "visible";
      if (cs.maxHeight && cs.maxHeight !== "none") el.style.maxHeight = "none";
      if (cs.height && cs.height !== "auto" && !cs.height.endsWith("%")) el.style.height = "auto";
    });
    clone.querySelectorAll<HTMLElement>(".no-print").forEach((el) => {
      el.style.display = "none";
    });
    return clone;
  };

  const downloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);

    const offscreen = document.createElement("div");
    offscreen.style.cssText = "position:fixed;left:-9999px;top:0;width:900px;background:#fff;z-index:-1;";

    try {
      const clone = buildClone();
      if (!clone) throw new Error("Không tìm thấy nội dung bài viết");

      offscreen.appendChild(clone);
      document.body.appendChild(offscreen);

      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const [{ jsPDF }, html2canvasModule] = await Promise.all([import("jspdf"), import("html2canvas")]);
      const html2canvas = html2canvasModule.default;

      const canvas = await html2canvas(offscreen, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 900,
      });

      const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 24;
      const imgW = pageW - margin * 2;
      const pxPerPt = canvas.width / imgW;
      const pageSlicePx = Math.floor((pageH - margin * 2) * pxPerPt);
      const total = canvas.height;
      let page = 0;
      while (page * pageSlicePx < total) {
        const sliceH = Math.min(pageSlicePx, total - page * pageSlicePx);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = sliceH;
        const ctx = slice.getContext("2d");
        if (!ctx) break;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, page * pageSlicePx, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        const imgH = sliceH / pxPerPt;
        if (page > 0) pdf.addPage();
        pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, imgW, imgH);
        page += 1;
      }

      const name =
        (document.title || "tai-lieu")
          .split(" - ")[0]
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/đ/g, "d")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || "tai-lieu";
      pdf.save(`${name}.pdf`);
    } catch (e) {
      alert(
        `Không tạo được PDF: ${e instanceof Error ? e.message : "Lỗi"}. Bạn có thể dùng nút In rồi chọn "Lưu dưới dạng PDF".`,
      );
    } finally {
      if (document.body.contains(offscreen)) document.body.removeChild(offscreen);
      setPdfBusy(false);
    }
  };

  const printFull = () => {
    const clone = buildClone();
    if (!clone) { window.print(); return; }

    const styles = Array.from(document.styleSheets)
      .map((ss) => {
        try { return Array.from(ss.cssRules).map((r) => r.cssText).join("\n"); } catch { return ""; }
      })
      .join("\n");

    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) { window.print(); return; }
    win.document.write(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${document.title}</title><style>${styles}</style></head><body>${clone.outerHTML}</body></html>`,
    );
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 800);
  };

  return (
    <div className="no-print flex items-center gap-1.5">
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-2 py-2 text-[#444] hover:bg-[#f5f7fa] md:px-3"
        title="Sao chép liên kết"
      >
        {copied ? <Check size={16} className="text-[#2e7d32]" /> : <Link2 size={16} />}
        {!compact && <span className="hidden md:inline">{copied ? "Đã sao chép" : "Chia sẻ"}</span>}
      </button>
      <button
        type="button"
        onClick={downloadPdf}
        disabled={pdfBusy}
        className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-2 py-2 text-[#444] hover:bg-[#f5f7fa] disabled:opacity-60 md:px-3"
        title="Tải PDF"
      >
        {pdfBusy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        {!compact && <span className="hidden md:inline">{pdfBusy ? "Đang tạo PDF..." : "Tải PDF"}</span>}
      </button>
      <button
        type="button"
        onClick={printFull}
        className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-2 py-2 text-[#444] hover:bg-[#f5f7fa] md:px-3"
        title="In"
      >
        <Printer size={16} />
        {!compact && <span className="hidden md:inline">In</span>}
      </button>
    </div>
  );
}
