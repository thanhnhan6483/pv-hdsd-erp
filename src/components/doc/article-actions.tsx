"use client";

import { Printer, Link2, Check, Download, Loader2 } from "lucide-react";
import { useState } from "react";

export function ArticleActions() {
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

  const downloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    const articleEl = document.querySelector("main article") as HTMLElement | null;
    const hidden: HTMLElement[] = [];
    try {
      if (!articleEl) throw new Error("Không tìm thấy nội dung bài viết");
      // Ẩn tạm các phần không cần đưa vào PDF (nút bấm, breadcrumb, điều hướng).
      articleEl.querySelectorAll<HTMLElement>(".no-print").forEach((el) => {
        hidden.push(el);
        el.dataset.pdfPrevDisplay = el.style.display;
        el.style.display = "none";
      });

      const [{ jsPDF }, html2canvasModule] = await Promise.all([import("jspdf"), import("html2canvas")]);
      const html2canvas = html2canvasModule.default;
      const canvas = await html2canvas(articleEl, { scale: 2, backgroundColor: "#ffffff", useCORS: true });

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
        const imgH = (sliceH / pxPerPt);
        if (page > 0) pdf.addPage();
        pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, imgW, imgH);
        page += 1;
      }

      const name = (document.title || "tai-lieu").split(" - ")[0].trim().toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tai-lieu";
      pdf.save(`${name}.pdf`);
    } catch (e) {
      alert(`Không tạo được PDF: ${e instanceof Error ? e.message : "Lỗi"}. Bạn có thể dùng nút In rồi chọn "Lưu dưới dạng PDF".`);
    } finally {
      for (const el of hidden) {
        el.style.display = el.dataset.pdfPrevDisplay ?? "";
        delete el.dataset.pdfPrevDisplay;
      }
      setPdfBusy(false);
    }
  };

  return (
    <div className="no-print flex items-center gap-2">
      <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-3 py-2 text-[15px] text-[#444] hover:bg-[#f5f7fa]" title="Sao chép liên kết">
        {copied ? <Check size={16} className="text-[#2e7d32]" /> : <Link2 size={16} />}
        {copied ? "Đã sao chép" : "Chia sẻ"}
      </button>
      <button type="button" onClick={downloadPdf} disabled={pdfBusy} className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-3 py-2 text-[15px] text-[#444] hover:bg-[#f5f7fa] disabled:opacity-60" title="Tải bài viết dưới dạng PDF">
        {pdfBusy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        {pdfBusy ? "Đang tạo PDF..." : "Tải PDF"}
      </button>
      <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] bg-white px-3 py-2 text-[15px] text-[#444] hover:bg-[#f5f7fa]" title="In bài viết">
        <Printer size={16} />
        In
      </button>
    </div>
  );
}
