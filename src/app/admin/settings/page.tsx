"use client";
import { useEffect, useState } from "react";
import { Upload, FileArchive, FileJson, RefreshCw, Database, Save, SlidersHorizontal, Info, Users } from "lucide-react";
import Link from "next/link";
import {
  downloadExportZip,
  fetchExportJson,
  uploadImportJson,
  uploadImportZip,
  reseedBackend,
  getSettings,
  saveSettings,
  type AppSettings,
} from "@/lib/workspace/repo";

const DEFAULT_SETTINGS: AppSettings = {
  maxUploadMb: 20,
  autoPruneMedia: true,
  allowedAttachmentExt: "pdf,doc,docx,xls,xlsx,ppt,pptx,zip,rar,7z,txt,csv,rtf,jpg,jpeg,png,gif,webp",
};

export default function SettingsPage() {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [config, setConfig] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [configLoaded, setConfigLoaded] = useState(false);

  useEffect(() => {
    getSettings().then((s) => { setConfig(s); setConfigLoaded(true); }).catch(() => setConfigLoaded(true));
  }, []);

  const saveConfig = async () => {
    setBusy("config"); setMsg(""); setErr("");
    try {
      const next = await saveSettings(config);
      setConfig(next);
      setMsg("Đã lưu cấu hình chung.");
    } catch (e: any) { setErr(e?.message || "Lỗi lưu cấu hình"); }
    finally { setBusy(""); }
  };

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
      setMsg("Đã xuất file JSON dữ liệu cục bộ.");
    } catch (e: any) { setErr(e?.message || "Lỗi xuất JSON"); }
    finally { setBusy(""); }
  };

  const exportZip = async () => {
    setBusy("export-zip"); setMsg(""); setErr("");
    try {
      const blob = await downloadExportZip();
      downloadBlob(blob, `hdsd-export-${new Date().toISOString().slice(0, 10)}.zip`);
      setMsg("Đã xuất gói ZIP gồm JSON và ảnh/file đính kèm.");
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi xuất ZIP"); }
    finally { setBusy(""); }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!confirm("Nhập dữ liệu sẽ thay thế toàn bộ đơn vị, menu và bài viết hiện tại. Tiếp tục?")) return;
    setBusy("import"); setMsg(""); setErr("");
    try {
      if (file.name.toLowerCase().endsWith(".zip")) {
        const res = await uploadImportZip(file);
        setMsg(`Đã nhập ZIP thành công. Đơn vị: ${res.companies}, bài viết: ${res.articles}, file: ${res.files}.`);
      } else {
        const res = await uploadImportJson(file);
        setMsg(`Đã nhập JSON thành công. Đơn vị: ${res.companies}, bài viết: ${res.articles}.`);
      }
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi nhập dữ liệu"); }
    finally { setBusy(""); }
  };

  const reseed = async () => {
    if (!confirm("Khôi phục dữ liệu mẫu? Các thay đổi JSON cục bộ sẽ bị xóa và trở về bản mẫu ban đầu.")) return;
    setBusy("reseed"); setMsg(""); setErr("");
    try {
      const res = await reseedBackend();
      setMsg(`Đã khôi phục dữ liệu mẫu (${res.companies} đơn vị, ${res.articles} bài viết, ${res.media} file media).`);
    } catch (e: any) { setErr(e?.message || "Lỗi khôi phục dữ liệu mẫu"); }
    finally { setBusy(""); }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Cài đặt</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Thiết lập các tùy chọn có thể chỉnh sửa và xem thông tin hệ thống (chỉ đọc).</p>

      {msg && <div className="mt-4 rounded border border-[#cde7d0] bg-[#f3fbf4] px-4 py-3 text-sm text-[#2e7d32]">{msg}</div>}
      {err && <div className="mt-4 rounded border border-[#f2caca] bg-[#fff5f5] px-4 py-3 text-sm text-[#c62828]">{err}</div>}

      {/* QUẢN LÝ TÀI KHOẢN */}
      <section className="mt-7">
        <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#1565c0] pb-2">
          <Users size={18} className="text-[#1565c0]" />
          <h2 className="text-lg font-semibold text-[#1a1a1a]">Tài khoản quản trị</h2>
        </div>
        <p className="mt-2 text-sm text-[#5f6b7a]">Tạo và quản lý nhiều tài khoản đăng nhập vào khu vực quản trị.</p>
        <div className="mt-4">
          <Link href="/admin/settings/accounts" className="inline-flex items-center gap-2 rounded border border-[#1565c0] bg-white px-4 py-2 text-sm font-medium text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline">
            <Users size={15} /> Quản lý tài khoản
          </Link>
        </div>
      </section>

      {/* PHẦN 1: CẤU HÌNH (CÓ THỂ CHỈNH SỬA) */}
      <section className="mt-7">
        <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#1565c0] pb-2">
          <SlidersHorizontal size={18} className="text-[#1565c0]" />
          <h2 className="text-lg font-semibold text-[#1a1a1a]">Cấu hình</h2>
          <span className="rounded bg-[#e8f1fb] px-2 py-0.5 text-xs font-medium text-[#1565c0]">Có thể chỉnh sửa</span>
        </div>
        <p className="mt-2 text-sm text-[#5f6b7a]">Các thiết lập bên dưới áp dụng ngay cho toàn bộ đơn vị khi lưu nội dung.</p>

        <div className="mt-4 space-y-5">
          <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
            <h3 className="text-base font-semibold text-[#1a1a1a]">Cấu hình tải file &amp; nội dung</h3>
            <p className="mt-1 text-sm text-[#5f6b7a]">Áp dụng cho toàn bộ đơn vị khi tải ảnh/file đính kèm trong trình soạn thảo bài viết.</p>

            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-[#333]">Dung lượng tối đa mỗi file tải lên (MB)</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={config.maxUploadMb}
                  onChange={(e) => setConfig((c) => ({ ...c, maxUploadMb: Number(e.target.value) }))}
                  className="mt-1.5 w-full rounded border border-[#d6dce5] px-3 py-2 text-sm outline-none focus:border-[#1565c0]"
                />
                <span className="mt-1 block text-xs text-[#7a8694]">Từ 1 đến 500 MB. File vượt quá dung lượng sẽ bị từ chối khi tải lên.</span>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-[#333]">Định dạng file đính kèm được phép</span>
                <input
                  type="text"
                  value={config.allowedAttachmentExt}
                  onChange={(e) => setConfig((c) => ({ ...c, allowedAttachmentExt: e.target.value }))}
                  placeholder="pdf,doc,docx,xls,xlsx"
                  className="mt-1.5 w-full rounded border border-[#d6dce5] px-3 py-2 text-sm outline-none focus:border-[#1565c0]"
                />
                <span className="mt-1 block text-xs text-[#7a8694]">Danh sách đuôi file cách nhau dấu phẩy. Để trống nếu cho phép mọi định dạng.</span>
              </label>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-[#444]">
              <input
                type="checkbox"
                checked={config.autoPruneMedia}
                onChange={(e) => setConfig((c) => ({ ...c, autoPruneMedia: e.target.checked }))}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium text-[#333]">Tự động xóa ảnh/file không còn dùng khi lưu hoặc xóa bài viết</span>
                <span className="mt-0.5 block text-xs text-[#7a8694]">Giúp tránh tồn đọng file rác trong <code>public/uploads</code>.</span>
              </span>
            </label>

            <div className="mt-4 flex items-center gap-3">
              <button type="button" disabled={!configLoaded || !!busy} onClick={saveConfig} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
                <Save size={15} /> {busy === "config" ? "Đang lưu..." : "Lưu cấu hình"}
              </button>
              <button type="button" disabled={!!busy} onClick={() => setConfig(DEFAULT_SETTINGS)} className="rounded border border-[#d6dce5] bg-white px-3 py-2 text-sm text-[#555] hover:bg-[#f5f7fa]">
                Về mặc định
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
            <h3 className="text-base font-semibold text-[#1a1a1a]">Nhập / Xuất dữ liệu</h3>
            <p className="mt-2 text-sm text-[#5f6b7a]">Sao lưu dữ liệu JSON và file đính kèm, khôi phục từ bản backup hoặc dữ liệu mẫu.</p>

            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              <div className="rounded-lg border border-[#eef2f6] bg-[#fafbfd] p-4">
                <h4 className="text-sm font-semibold text-[#1a1a1a]">Xuất gói sao lưu (Backup)</h4>
                <p className="mt-2 text-sm text-[#5f6b7a]">Tải toàn bộ dữ liệu đơn vị, menu, bài viết và ảnh/file đính kèm cục bộ.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button disabled={!!busy} onClick={exportZip} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
                    <FileArchive size={16} /> {busy === "export-zip" ? "Đang xuất..." : "Xuất ZIP (data + ảnh)"}
                  </button>
                  <button disabled={!!busy} onClick={exportJson} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] bg-white px-4 py-2 text-sm hover:bg-[#f5f7fa] disabled:opacity-60">
                    <FileJson size={16} /> {busy === "export-json" ? "Đang xuất..." : "Xuất JSON"}
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-[#eef2f6] bg-[#fafbfd] p-4">
                <h4 className="text-sm font-semibold text-[#1a1a1a]">Nhập dữ liệu / Khôi phục dữ liệu mẫu</h4>
                <p className="mt-2 text-sm text-[#5f6b7a]">Nhập từ file ZIP (có ảnh/file) hoặc JSON vào kho dữ liệu cục bộ.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#1565c0] bg-white px-4 py-2 text-sm font-medium text-[#1565c0] hover:bg-[#f3f8fd]">
                    <Upload size={16} /> {busy === "import" ? "Đang nhập..." : "Chọn file ZIP / JSON để nhập"}
                    <input type="file" accept=".zip,.json" className="hidden" onChange={handleImport} disabled={!!busy} />
                  </label>
                  <button disabled={!!busy} onClick={reseed} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] bg-white px-4 py-2 text-sm text-[#555] hover:bg-[#f5f7fa] disabled:opacity-60">
                    <RefreshCw size={15} /> {busy === "reseed" ? "Đang khôi phục..." : "Khôi phục dữ liệu mẫu"}
                  </button>
                </div>
                <p className="mt-3 text-xs text-[#7a8694]">Lưu ý: thao tác nhập sẽ thay thế dữ liệu JSON hiện tại.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PHẦN 2: THÔNG TIN (CHỈ ĐỌC) */}
      <section className="mt-9">
        <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#b0bcc9] pb-2">
          <Info size={18} className="text-[#5f6b7a]" />
          <h2 className="text-lg font-semibold text-[#1a1a1a]">Thông tin hệ thống</h2>
          <span className="rounded bg-[#f0f3f6] px-2 py-0.5 text-xs font-medium text-[#5f6b7a]">Chỉ đọc</span>
        </div>
        <p className="mt-2 text-sm text-[#5f6b7a]">Các thông tin dưới đây mang tính tham khảo, không chỉnh sửa trực tiếp trên giao diện.</p>

        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
            <h3 className="text-base font-semibold text-[#1a1a1a]">Thông tin chung</h3>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-[#7a8694]">Tên hệ thống</dt><dd className="font-medium text-[#333]">HDSD - Hệ thống hướng dẫn sử dụng phần mềm</dd></div>
              <div><dt className="text-[#7a8694]">Phiên bản</dt><dd className="font-medium text-[#333]">2.0.0 (JSON cục bộ)</dd></div>
              <div><dt className="text-[#7a8694]">Frontend</dt><dd className="font-medium text-[#333]">Next.js (App Router) + TypeScript + Tailwind</dd></div>
              <div><dt className="text-[#7a8694]">Lưu trữ dữ liệu</dt><dd className="font-medium text-[#333]">File JSON cục bộ + thư mục uploads</dd></div>
            </dl>
          </div>

          <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#1a1a1a]"><Database size={16} className="text-[#1565c0]" /> Môi trường lưu trữ &amp; đăng nhập</h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#444]">
              <li>Đơn vị, menu và bài viết được lưu trong <code>data/local</code>; dữ liệu mẫu gốc trong <code>data</code> không bị ghi đè.</li>
              <li>Ảnh và file đính kèm mới được lưu trong <code>public/uploads</code>.</li>
              <li>Đây là chỗ lưu tạm trên máy hiện tại, không dùng để đồng bộ giữa nhiều máy.</li>
              <li>Tài khoản mặc định khi chạy môi trường development: <code>admin</code> / <code>admin123</code>. Có thể đổi bằng <code>LOCAL_ADMIN_USERNAME</code> và <code>LOCAL_ADMIN_PASSWORD</code>.</li>
              <li>Dùng mục <strong>Nhập / Xuất dữ liệu</strong> ở phần Cấu hình để sao lưu hoặc khôi phục dữ liệu.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
