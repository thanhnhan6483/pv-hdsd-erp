"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Save, X } from "lucide-react";
import { getAllCompanies, upsertCompany, deleteCompany, getMenu, saveMenu } from "@/lib/workspace/repo";
import type { Company } from "@/lib/data/types";
import { nowIso, slugify } from "@/lib/utils";

const empty: Partial<Company> = { name: "", slug: "", description: "", status: "active", order: 0 };

export default function CompaniesAdminPage() {
  const [items, setItems] = useState<Company[]>([]);
  const [editing, setEditing] = useState<Partial<Company> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");

  const load = async () => setItems(await getAllCompanies());
  useEffect(() => { load(); }, []);

  const startNew = () => { setIsNew(true); setEditing({ ...empty, order: items.length }); setError(""); };
  const startEdit = (c: Company) => { setIsNew(false); setEditing({ ...c }); setError(""); };
  const cancel = () => { setEditing(null); setIsNew(false); setError(""); };

  const onChange = (field: keyof Company, value: any) => {
    setEditing((prev) => {
      const next = { ...(prev || {}), [field]: value };
      if (field === "name" && isNew) next.slug = slugify(String(value));
      return next;
    });
  };

  const save = async () => {
    if (!editing?.name?.trim()) { setError("Tên công ty không được để trống."); return; }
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
      status: (editing.status as any) || "active",
      order: Number(editing.order || 0),
      createdAt: editing.createdAt || now,
      updatedAt: now,
    };
    try {
      await upsertCompany(company, isNew);
      // ensure menu exists
      const menu = await getMenu(company.id);
      if (!menu) {
        await saveMenu({ companyId: company.id, items: [{ id: `${company.id}-toc`, type: "toc", title: "Mục lục", slug: "muc-luc", order: 0 }] });
      }
      cancel();
      await load();
    } catch (e: any) {
      setError(e?.message || "Lưu công ty thất bại.");
    }
  };

  const remove = async (c: Company) => {
    if (!confirm(`Xóa công ty "${c.name}"? Toàn bộ menu, bài viết và file upload của công ty sẽ bị xóa vĩnh viễn.`)) return;
    try {
      await deleteCompany(c.id);
      await load();
    } catch (e: any) {
      alert(e?.message || "Xóa công ty thất bại.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý công ty</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Mỗi công ty có menu và bài viết hướng dẫn riêng.</p>
        </div>
        <button onClick={startNew} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2]">
          <Plus size={16} /> Thêm công ty
        </button>
      </div>

      {editing && (
        <div className="mt-5 rounded-lg border border-[#b9d7f5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">{isNew ? "Thêm công ty mới" : "Sửa thông tin công ty"}</h2>
          {error && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{error}</div>}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-[#333]">Tên công ty <span className="text-red-600">*</span></span>
              <input value={editing.name || ""} onChange={(e) => onChange("name", e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-[#333]">Mã công ty (slug) <span className="text-red-600">*</span></span>
              <input value={editing.slug || ""} onChange={(e) => onChange("slug", e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" placeholder="vd: minh-duc" />
              <span className="mt-1 block text-xs text-[#7a8694]">Dùng trong URL: /c/{editing.slug || "slug"}</span>
            </label>
            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-medium text-[#333]">Mô tả</span>
              <textarea value={editing.description || ""} onChange={(e) => onChange("description", e.target.value)} rows={2} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-[#333]">Thứ tự</span>
              <input type="number" value={editing.order ?? 0} onChange={(e) => onChange("order", Number(e.target.value))} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-[#333]">Trạng thái</span>
              <select value={editing.status || "active"} onChange={(e) => onChange("status", e.target.value)} className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]">
                <option value="active">Hiển thị</option>
                <option value="hidden">Ẩn</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={save} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2]"><Save size={15} /> Lưu</button>
            <button onClick={cancel} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm text-[#444] hover:bg-[#f5f7fa]"><X size={15} /> Hủy</button>
          </div>
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#f7f9fb] text-left text-[#555]">
            <tr>
              <th className="px-4 py-3 font-medium">Tên công ty</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Trạng thái</th>
              <th className="px-4 py-3 font-medium">Thứ tự</th>
              <th className="px-4 py-3 font-medium w-[140px]">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t border-[#eef2f6]">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#1a1a1a]">{c.name}</div>
                  <div className="text-xs text-[#7a8694]">{c.description}</div>
                </td>
                <td className="px-4 py-3 text-[#555]">{c.slug}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${c.status === "active" ? "bg-[#e8f5e9] text-[#2e7d32]" : "bg-[#f5f5f5] text-[#777]"}`}>
                    {c.status === "active" ? "Hiển thị" : "Ẩn"}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#555]">{c.order}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={() => startEdit(c)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#eef2f6] hover:text-[#1565c0]" title="Sửa"><Pencil size={16} /></button>
                    <button onClick={() => remove(c)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#7a8694]">Chưa có công ty nào.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
