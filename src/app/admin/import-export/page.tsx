"use client";
import { useState } from "react";
import { Upload, FileArchive, FileJson, RefreshCw, Database } from "lucide-react";
import {
  downloadExportZip,
  fetchExportJson,
  uploadImportJson,
  uploadImportZip,
  reseedBackend,
} from "@/lib/workspace/repo";

export default function ImportExportPage() {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = async () => {
    setBusy("export-json"); setMsg(""); setErr("");
    try {
      const data = await fetchExportJson();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      downloadBlob(blob, `hdsd-data-${new Date().toISOString().slice(0, 10)}.json`);
      setMsg("Đã xuất file JSON dữ liệu từ Laravel API.");
    } catch (e: any) { setErr(e?.message || "Lỗi xuất JSON"); }
    finally { setBusy(""); }
  };

  const exportZip = async () => {
    setBusy("export-zip"); setMsg(""); setErr("");
    try {
      const blob = await downloadExportZip();
      downloadBlob(blob, `hdsd-export-${new Date().toISOString().slice(0, 10)}.zip`);
      setMsg("Đã xuất gói ZIP (MySQL data + ảnh/file đính kèm từ Laravel Storage).");
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi xuất ZIP"); }
    finally { setBusy(""); }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!confirm("Nhập dữ liệu sẽ thay thế toàn bộ công ty, menu, bài viết hiện tại trong MySQL. Tiếp tục?")) return;
    setBusy("import"); setMsg(""); setErr("");
    try {
      if (file.name.toLowerCase().endsWith(".zip")) {
        const res = await uploadImportZip(file);
        setMsg(`Đã nhập ZIP thành công vào MySQL & Storage. Công ty: ${res.companies}, bài viết: ${res.articles}, file: ${res.files}.`);
      } else {
        const res = await uploadImportJson(file);
        setMsg(`Đã nhập JSON thành công vào MySQL. Công ty: ${res.companies}, bài viết: ${res.articles}.`);
      }
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi nhập dữ liệu"); }
    finally { setBusy(""); }
  };

  const reseed = async () => {
    if (!confirm("Khôi phục dữ liệu mẫu từ Laravel Seeder? Toàn bộ dữ liệu và ảnh hiện tại sẽ được reset về bản mẫu ban đầu.")) return;
    setBusy("reseed"); setMsg(""); setErr("");
    try {
      const res = await reseedBackend();
      setMsg(`Đã khôi phục dữ liệu từ Seeder thành công (${res.companies} công ty, ${res.articles} bài viết, ${res.media} file media).`);
    } catch (e: any) { setErr(e?.message || "Lỗi khôi phục Seeder"); }
    finally { setBusy(""); }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Nhập / Xuất dữ liệu</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Sao lưu dữ liệu MySQL + Storage ra file ZIP/JSON, khôi phục từ bản backup hoặc chạy lại Seeder.</p>

      {msg && <div className="mt-4 rounded border border-[#cde7d0] bg-[#f3fbf4] px-4 py-3 text-sm text-[#2e7d32]">{msg}</div>}
      {err && <div className="mt-4 rounded border border-[#f2caca] bg-[#fff5f5] px-4 py-3 text-sm text-[#c62828]">{err}</div>}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Xuất gói sao lưu (Backup)</h2>
          <p className="mt-2 text-sm text-[#5f6b7a]">Tải toàn bộ dữ liệu công ty, menu, bài viết và ảnh/file đính kèm từ máy chủ Laravel.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button disabled={!!busy} onClick={exportZip} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
              <FileArchive size={16} /> {busy === "export-zip" ? "Đang xuất..." : "Xuất ZIP (data + ảnh)"}
            </button>
            <button disabled={!!busy} onClick={exportJson} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm hover:bg-[#f5f7fa] disabled:opacity-60">
              <FileJson size={16} /> {busy === "export-json" ? "Đang xuất..." : "Xuất JSON"}
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Nhập dữ liệu / Khôi phục Seeder</h2>
          <p className="mt-2 text-sm text-[#5f6b7a]">Nhập từ file ZIP (đầy đủ cả ảnh/file) hoặc JSON để nạp trực tiếp vào MySQL.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#1565c0] px-4 py-2 text-sm font-medium text-[#1565c0] hover:bg-[#f3f8fd]">
              <Upload size={16} /> {busy === "import" ? "Đang nhập..." : "Chọn file ZIP / JSON để nhập"}
              <input type="file" accept=".zip,.json" className="hidden" onChange={handleImport} disabled={!!busy} />
            </label>
            <button disabled={!!busy} onClick={reseed} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm text-[#555] hover:bg-[#f5f7fa] disabled:opacity-60">
              <RefreshCw size={15} /> {busy === "reseed" ? "Đang khôi phục..." : "Khôi phục dữ liệu mẫu (Seeder)"}
            </button>
          </div>
          <p className="mt-3 text-xs text-[#7a8694]">Lưu ý: thao tác nhập hoặc chạy lại Seeder sẽ ghi đè dữ liệu hiện tại trong MySQL.</p>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#1a1a1a]"><Database size={18} className="text-[#1565c0]" /> Kết nối Backend Laravel</h2>
          <p className="mt-2 text-sm text-[#5f6b7a]">
            Dữ liệu được lưu trực tiếp vào cơ sở dữ liệu MySQL (<code>be_huong_dan_erp</code>) và thư mục <code>storage/app/public/uploads</code> của Laravel.
            Khi triển khai lên hosting, chỉ cần cập nhật biến môi trường <code>LARAVEL_API_URL</code> của Next.js trỏ sang domain Backend Laravel.
          </p>
        </div>
      </div>
    </div>
  );
}
