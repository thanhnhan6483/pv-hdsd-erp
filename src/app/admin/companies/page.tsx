"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Save, X, ExternalLink, ChevronUp, ChevronDown, Eye, EyeOff, Building2 } from "lucide-react";
import { getAllCompanies, upsertCompany, deleteCompany, getMenu, saveMenu, uploadCompanyLogo } from "@/lib/workspace/repo";
import type { Company } from "@/lib/data/types";
import { nowIso, slugify } from "@/lib/utils";

const empty: Partial<Company> = { name: "", slug: "", description: "", status: "active", order: 0 };

export default function CompaniesAdminPage() {
  const [items, setItems] = useState<Company[]>([]);
  const [editing, setEditing] = useState<Partial<Company> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");

  const load = async () => setItems(await getAllCompanies());
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") cancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);

  useEffect(() => {
    return () => { if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview); };
  }, [logoPreview]);

  const startNew = () => { setIsNew(true); setEditing({ ...empty, order: items.length }); setError(""); setLogoFile(null); setLogoPreview(""); };
  const startEdit = (c: Company) => { setIsNew(false); setEditing({ ...c }); setError(""); setLogoFile(null); setLogoPreview(""); };
  const cancel = () => { setEditing(null); setIsNew(false); setError(""); setLogoFile(null); setLogoPreview(""); };

  const pickLogo = (file?: File) => {
    if (!file) return;
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setError("");
  };

  const onChange = (field: keyof Company, value: any) => {
    setEditing((prev) => {
      const next = { ...(prev || {}), [field]: value };
      if (field === "name" && isNew) next.slug = slugify(String(value));
      return next;
    });
  };

  const save = async () => {
    if (!editing?.name?.trim()) { setError("Tên đơn vị không được để trống."); return; }
    const slug = slugify(editing.slug || editing.name);
    if (!slug) { setError("Slug không hợp lệ."); return; }
    const dup = items.find((c) => c.slug === slug && c.id !== editing.id);
    if (dup) { setError("Slug đã tồn tại."); return; }
    const now = nowIso();
    const company: Company = {
      id: editing.id || slug,
      slug,
      name: editing.name!.trim(),
      description: editing.description || "",
      logo: editing.logo || "",
      status: (editing.status as any) || "active",
      order: Number(editing.order || 0),
      createdAt: editing.createdAt || now,
      updatedAt: now,
    };
    try {
      await upsertCompany(company, isNew);
      if (logoFile) await uploadCompanyLogo(company.id, logoFile);
      // ensure menu exists
      const menu = await getMenu(company.id);
      if (!menu) {
        await saveMenu({ companyId: company.id, items: [{ id: `${company.id}-toc`, type: "toc", title: "Mục lục", slug: "muc-luc", order: 0 }] });
      }
      cancel();
      await load();
    } catch (e: any) {
      setError(e?.message || "Lưu đơn vị thất bại.");
    }
  };

  const remove = async (c: Company) => {
    if (!confirm(`Xóa đơn vị "${c.name}"? Toàn bộ menu, bài viết và file upload của đơn vị sẽ bị xóa vĩnh viễn.`)) return;
    try {
      await deleteCompany(c.id);
      await load();
    } catch (e: any) {
      alert(e?.message || "Xóa đơn vị thất bại.");
    }
  };

  const persistOrder = async (next: Company[]) => {
    const normalized = next.map((c, i) => ({ ...c, order: i, updatedAt: nowIso() }));
    setItems(normalized);
    for (const c of normalized) {
      await upsertCompany(c, false);
    }
  };

  const move = async (id: string, dir: -1 | 1) => {
    const arr = [...items].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    const idx = arr.findIndex((c) => c.id === id);
    const j = idx + dir;
    if (idx < 0 || j < 0 || j >= arr.length) return;
    const tmp = arr[idx]; arr[idx] = arr[j]; arr[j] = tmp;
    try {
      await persistOrder(arr);
    } catch (e: any) {
      alert(e?.message || "Cập nhật thứ tự thất bại.");
      await load();
    }
  };

  const toggleStatus = async (c: Company) => {
    try {
      await upsertCompany({ ...c, status: c.status === "active" ? "hidden" : "active", updatedAt: nowIso() }, false);
      await load();
    } catch (e: any) {
      alert(e?.message || "Cập nhật trạng thái thất bại.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý đơn vị</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Mỗi đơn vị có menu và bài viết hướng dẫn riêng.</p>
        </div>
        <button onClick={startNew} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2]">
          <Plus size={16} /> Thêm đơn vị
        </button>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={cancel} role="dialog" aria-modal="true" aria-label={isNew ? "Thêm đơn vị mới" : "Sửa thông tin đơn vị"}>
          <div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-[#1a1a1a]">{isNew ? "Thêm đơn vị mới" : "Sửa thông tin đơn vị"}</h3>
              <button type="button" onClick={cancel} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Đóng (Esc)"><X size={18} /></button>
            </div>
            {error && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{error}</div>}
            <div className="mt-4 space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Tên đơn vị <span className="text-red-600">*</span></span>
                <input value={editing.name || ""} onChange={(e) => onChange("name", e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Mã đơn vị (slug) <span className="text-red-600">*</span></span>
                <input value={editing.slug || ""} onChange={(e) => onChange("slug", e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" placeholder="vd: minh-duc" />
                <span className="mt-1 block text-xs text-[#7a8694]">Dùng trong URL: /c/{editing.slug || "slug"}</span>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Mô tả</span>
                <textarea value={editing.description || ""} onChange={(e) => onChange("description", e.target.value)} rows={2} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
              </label>
              <div className="flex items-start gap-4 rounded border border-[#eef2f6] bg-[#fafbfd] p-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-[#d6dce5] bg-white">
                  {(logoPreview || editing.logo)
                    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logoPreview || editing.logo} alt="Logo đơn vị" className="h-full w-full object-contain" />
                    : <Building2 size={30} className="text-[#90a4c0]" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <span className="mb-1.5 block font-medium">Logo đơn vị</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#1565c0] bg-white px-3 py-1.5 text-xs font-medium text-[#1565c0] hover:bg-[#f3f8fd]">
                      Chọn ảnh logo
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    {(editing.logo || logoFile) && (
                      <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(""); onChange("logo", ""); }} className="rounded border border-[#d6dce5] bg-white px-3 py-1.5 text-xs text-[#c62828] hover:bg-[#fff5f5]">
                        Dùng logo mặc định
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-[#7a8694]">Hiển thị trên trang chủ và trang tài liệu của đơn vị. Không chọn thì dùng logo mặc định.</p>
                </div>
              </div>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Trạng thái</span>
                <select value={editing.status || "active"} onChange={(e) => onChange("status", e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                  <option value="active">Hiển thị</option>
                  <option value="hidden">Ẩn</option>
                </select>
              </label>
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={save} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2]"><Save size={15} /> Lưu</button>
              <button onClick={cancel} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm hover:bg-[#f5f7fa]"><X size={15} /> Hủy</button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#f7f9fb] text-left text-[#555]">
            <tr>
              <th className="px-4 py-3 font-medium w-[80px]">Logo</th>
              <th className="px-4 py-3 font-medium">Tên đơn vị</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Xem chi tiết</th>
              <th className="px-4 py-3 font-medium w-[220px]">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className={`border-t border-[#eef2f6] ${c.status === "hidden" ? "opacity-70" : ""}`}>
                <td className="px-4 py-3">
                  <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded border border-[#e7ebf0] bg-white">
                    {c.logo
                      ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.logo} alt={`Logo ${c.name}`} className="h-full w-full object-contain" />
                      : <Building2 size={22} className="text-[#90a4c0]" />}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="font-medium text-[#1a1a1a]">{c.name}</div>
                    {c.status === "hidden" && <span className="inline-flex rounded bg-[#f5f5f5] px-1.5 py-0.5 text-[10px] font-medium text-[#777]">Ẩn</span>}
                  </div>
                  <div className="text-xs text-[#7a8694]">{c.description}</div>
                </td>
                <td className="px-4 py-3 text-[#555]">{c.slug}</td>
                <td className="px-4 py-3">
                  <a
                    href={`/c/${c.slug || c.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs font-medium text-[#1565c0] hover:bg-[#f3f8fd] hover:no-underline"
                    title="Xem trang đơn vị"
                  >
                    <ExternalLink size={14} /> Xem trang
                  </a>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-0.5">
                    <button onClick={() => move(c.id, -1)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Lên"><ChevronUp size={15} /></button>
                    <button onClick={() => move(c.id, 1)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title="Xuống"><ChevronDown size={15} /></button>
                    <button onClick={() => toggleStatus(c)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]" title={c.status === "active" ? "Ẩn" : "Hiện"}>{c.status === "active" ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                    <button onClick={() => startEdit(c)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]" title="Sửa"><Pencil size={16} /></button>
                    <button onClick={() => remove(c)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-[#7a8694]">Chưa có đơn vị nào.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
