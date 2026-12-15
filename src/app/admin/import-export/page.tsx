"use client";
import { useState } from "react";
import { Upload, FileArchive, FileJson, RefreshCw, Info, Save } from "lucide-react";

import { exportWorkspace, importWorkspace, clearWorkspace, seedWorkspace, syncWorkspaceToProject } from "@/lib/workspace/repo";
import type { WorkspaceData } from "@/lib/data/types";

import JSZip from "jszip";

export default function ImportExportPage() {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };

  const saveToProject = async () => {
    setBusy("save-project"); setMsg(""); setErr("");
    try {
      const result = await syncWorkspaceToProject();
      setMsg(`Đã lưu vào project (data/ + public/uploads/). Công ty: ${result.companies}, ảnh: ${result.imagesWritten}. Các trang public sẽ cập nhật ở lần truy cập tiếp theo.`);
    } catch (e: any) { setErr(e?.message || "Lỗi lưu vào project"); }
    finally { setBusy(""); }
  };


  const exportJson = async () => {
    setBusy("export-json"); setMsg(""); setErr("");
    try {
      const data = await exportWorkspace();
      const clean = {
        exportedAt: new Date().toISOString(),
        companies: data.companies,
        menus: data.menus,
        articles: data.articles,
        images: Object.values(data.imageBlobs || {}).map(({ path, companyId, articleId, name, updatedAt }) => ({ path, companyId, articleId, name, updatedAt })),
        attachments: Object.values(data.attachmentBlobs || {}).map(({ path, companyId, articleId, name, updatedAt }) => ({ path, companyId, articleId, name, updatedAt })),
      };
      const blob = new Blob([JSON.stringify(clean, null, 2)], { type: "application/json" });
      downloadBlob(blob, `hdsd-data-${new Date().toISOString().slice(0,10)}.json`);
      setMsg("Đã xuất file JSON dữ liệu.");
    } catch (e: any) { setErr(e?.message || "Lỗi xuất JSON"); }
    finally { setBusy(""); }
  };

  const exportZip = async () => {
    setBusy("export-zip"); setMsg(""); setErr("");
    try {
      const data = await exportWorkspace();
      const zip = new JSZip();
      zip.file("data/companies.json", JSON.stringify({ companies: data.companies }, null, 2));
      for (const company of data.companies) {
        const menu = data.menus[company.id] || { companyId: company.id, items: [] };
        const articles = data.articles[company.id] || [];
        zip.file(`data/companies/${company.id}/menu.json`, JSON.stringify(menu, null, 2));
        zip.file(`data/companies/${company.id}/articles.json`, JSON.stringify({ articles }, null, 2));
      }
      for (const img of Object.values(data.imageBlobs || {})) {
        const rel = img.path.replace(/^\/+/, "");
        const buf = await img.blob.arrayBuffer();
        zip.file(`public/${rel}`, buf);
      }
      for (const att of Object.values(data.attachmentBlobs || {})) {
        const rel = att.path.replace(/^\/+/, "");
        const buf = await att.blob.arrayBuffer();
        zip.file(`public/${rel}`, buf);
      }
      const manifest = {
        exportedAt: new Date().toISOString(),
        format: "hdsd-workspace-v1",
        companies: data.companies,
        menus: data.menus,
        articles: data.articles,
        images: Object.values(data.imageBlobs || {}).map(({ path, companyId, articleId, name, updatedAt }) => ({ path, companyId, articleId, name, updatedAt })),
        attachments: Object.values(data.attachmentBlobs || {}).map(({ path, companyId, articleId, name, updatedAt }) => ({ path, companyId, articleId, name, updatedAt })),
      };
      zip.file("hdsd-workspace.json", JSON.stringify(manifest, null, 2));
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, `hdsd-export-${new Date().toISOString().slice(0,10)}.zip`);
      setMsg("Đã xuất gói ZIP. (Dùng cho backup/chuyển máy; còn dev local có thể dùng nút 'Lưu vào project'.)");
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi xuất ZIP"); }
    finally { setBusy(""); }
  };

  const importJsonFile = async (file: File) => {
    setBusy("import"); setMsg(""); setErr("");
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (json.format === "hdsd-workspace-v1" || (json.companies && json.menus && json.articles)) {
        const ws: WorkspaceData = {
          companies: json.companies || [],
          menus: json.menus || {},
          articles: json.articles || {},
          imageBlobs: {},
        };
        const { db } = await import("@/lib/workspace/db");
        const existingImages = await db.images.toArray();
        for (const img of existingImages) ws.imageBlobs[img.path] = img;
        const existingAtts = await db.attachments.toArray();
        ws.attachmentBlobs = {};
        for (const att of existingAtts) ws.attachmentBlobs[att.path] = att;
        await importWorkspace(ws);
        setMsg("Đã nhập dữ liệu JSON vào workspace. (Ảnh/file blob cục bộ được giữ nguyên nếu có; nếu chuyển máy khác hãy nhập từ ZIP.)");
      } else {
        throw new Error("File JSON không đúng định dạng HDSD.");
      }
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi nhập JSON"); }
    finally { setBusy(""); }
  };

  const importZipFile = async (file: File) => {
    setBusy("import"); setMsg(""); setErr("");
    try {
      const zip = await JSZip.loadAsync(file);
      const manifestFile = zip.file("hdsd-workspace.json");
      let manifest: any = null;
      if (manifestFile) {
        manifest = JSON.parse(await manifestFile.async("string"));
      } else {
        const companiesFile = zip.file("data/companies.json");
        if (!companiesFile) throw new Error("Không tìm thấy data/companies.json trong ZIP.");
        const companiesJson = JSON.parse(await companiesFile.async("string"));
        manifest = { companies: companiesJson.companies || [], menus: {}, articles: {} };
        for (const c of manifest.companies) {
          const mf = zip.file(`data/companies/${c.id}/menu.json`);
          const af = zip.file(`data/companies/${c.id}/articles.json`);
          if (mf) manifest.menus[c.id] = JSON.parse(await mf.async("string"));
          if (af) manifest.articles[c.id] = (JSON.parse(await af.async("string")).articles) || [];
        }
      }
      const ws: WorkspaceData = { companies: manifest.companies || [], menus: manifest.menus || {}, articles: manifest.articles || {}, imageBlobs: {}, attachmentBlobs: {} };
      const fileEntries = Object.keys(zip.files).filter((p) => p.startsWith("public/uploads/") && !zip.files[p].dir);
      for (const p of fileEntries) {
        const fileObj = zip.file(p);
        if (!fileObj) continue;
        const blob = await fileObj.async("blob");
        const path = "/" + p.replace(/^public\//, "");
        const parts = path.split("/").filter(Boolean);
        const companyId = parts[1] || "";
        const articleId = parts[2] || "";
        const name = parts.slice(3).join("/") || parts[parts.length - 1] || "file";
        const record = { path, companyId, articleId, name, blob, updatedAt: new Date().toISOString() };
        if (path.includes("/attachments/")) ws.attachmentBlobs![path] = record;
        else ws.imageBlobs[path] = record;
      }
      await importWorkspace(ws);
      setMsg(`Đã nhập ZIP thành công. Công ty: ${ws.companies.length}, file: ${Object.keys(ws.imageBlobs).length + Object.keys(ws.attachmentBlobs || {}).length}.`);
    } catch (e: any) { console.error(e); setErr(e?.message || "Lỗi nhập ZIP"); }
    finally { setBusy(""); }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.name.endsWith(".zip")) await importZipFile(file);
    else await importJsonFile(file);
  };

  const reseed = async () => {
    if (!confirm("Khôi phục dữ liệu demo mẫu? Dữ liệu workspace hiện tại sẽ bị thay thế.")) return;
    setBusy("reseed"); setMsg(""); setErr("");
    try {
      const res = await fetch("/api/workspace/seed");
      const data = await res.json();
      await clearWorkspace();
      await seedWorkspace(data);
      setMsg("Đã khôi phục dữ liệu demo.");
    } catch (e: any) { setErr(e?.message || "Lỗi"); }
    finally { setBusy(""); }
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Nhập / Xuất dữ liệu</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Lưu nội dung workspace vào project (dev local) hoặc xuất/nhập để deploy/backup.</p>

      {msg && <div className="mt-4 rounded border border-[#cde7d0] bg-[#f3fbf4] px-4 py-3 text-sm text-[#2e7d32]">{msg}</div>}
      {err && <div className="mt-4 rounded border border-[#f2caca] bg-[#fff5f5] px-4 py-3 text-sm text-[#c62828]">{err}</div>}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-[#b9d7f5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Lưu vào project (dev local)</h2>
          <p className="mt-2 text-sm text-[#5f6b7a]">Ghi trực tiếp workspace hiện tại vào <code>data/</code> và <code>public/uploads/</code> trong project. Dùng khi bạn đang chạy <code>npm run dev</code> trên máy này.</p>
          <div className="mt-4">
            <button disabled={!!busy} onClick={saveToProject} className="inline-flex items-center gap-2 rounded bg-[#2e7d32] px-4 py-2 text-sm font-medium text-white hover:bg-[#256628] disabled:opacity-60">
              <Save size={16} /> {busy === 'save-project' ? 'Đang lưu...' : 'Lưu vào project (data/)'}
            </button>
          </div>
          <p className="mt-3 text-xs text-[#7a8694]">Sau khi lưu, refresh trang public. (Route mới có thể cần dev server tự reload; nếu chưa thấy, restart <code>npm run dev</code>.)</p>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Xuất gói (backup / deploy)</h2>
          <p className="mt-2 text-sm text-[#5f6b7a]">Dùng khi muốn commit lên GitHub/Vercel hoặc chuyển máy.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button disabled={!!busy} onClick={exportZip} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
              <FileArchive size={16} /> {busy === 'export-zip' ? 'Đang xuất...' : 'Xuất ZIP (data + ảnh)'}
            </button>
            <button disabled={!!busy} onClick={exportJson} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm hover:bg-[#f5f7fa] disabled:opacity-60">
              <FileJson size={16} /> {busy === 'export-json' ? 'Đang xuất...' : 'Xuất JSON'}
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Nhập dữ liệu</h2>
          <p className="mt-2 text-sm text-[#5f6b7a]">Nhập từ file ZIP (khuyến nghị) hoặc JSON để tiếp tục chỉnh sửa.</p>
          <div className="mt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#1565c0] px-4 py-2 text-sm font-medium text-[#1565c0] hover:bg-[#f3f8fd]">
              <Upload size={16} /> {busy === 'import' ? 'Đang nhập...' : 'Chọn file ZIP / JSON để nhập'}
              <input type="file" accept=".zip,.json" className="hidden" onChange={handleImport} disabled={!!busy} />
            </label>
          </div>
          <div className="mt-4">
            <button disabled={!!busy} onClick={reseed} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm text-[#555] hover:bg-[#f5f7fa] disabled:opacity-60">
              <RefreshCw size={15} /> Khôi phục dữ liệu demo
            </button>
          </div>
          <p className="mt-3 text-xs text-[#7a8694]">Lưu ý: nhập dữ liệu sẽ thay thế workspace hiện tại trên trình duyệt này.</p>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#1a1a1a]"><Info size={18} className="text-[#1565c0]" /> Deploy GitHub + Vercel</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#444]">
            <li>Bấm <b>Lưu vào project</b> (hoặc xuất ZIP rồi copy đè <code>data/</code>, <code>public/uploads/</code>).</li>
            <li>Commit & push:
              <pre className="mt-2 overflow-x-auto rounded bg-[#f5f7fa] p-3 text-xs text-[#333]">{`git add data public/uploads
git commit -m "cap nhat noi dung HDSD"
git push`}</pre>
            </li>
            <li>Vercel tự build lại và publish.</li>
          </ol>
          <div className="mt-4 rounded border border-[#fde7b0] bg-[#fffaf0] px-4 py-3 text-sm text-[#7a5a00]">
            <b>Lưu ý:</b> Trên Vercel (serverless) không ghi file trực tiếp, nên khi deploy dùng ZIP/commit. Nút &quot;Lưu vào project&quot; chỉ dùng khi chạy dev local.
          </div>
        </div>
      </div>
    </div>
  );
}
