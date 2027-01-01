"use client";
import { useEffect, useState } from "react";
import { Plus, KeyRound, Trash2, Save, X, ShieldCheck, User } from "lucide-react";

interface AdminUser {
  id: string;
  username: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
  return json as T;
}

export default function AccountsPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // Modal tạo tài khoản
  const [showCreate, setShowCreate] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [createErr, setCreateErr] = useState("");
  const [createBusy, setCreateBusy] = useState(false);

  // Modal đổi mật khẩu
  const [changingId, setChangingId] = useState<string | null>(null);
  const [changePassword, setChangePassword] = useState("");
  const [changeErr, setChangeErr] = useState("");
  const [changeBusy, setChangeBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<AdminUser[]>("/api/auth/users");
      setUsers(data);
    } catch (e: any) {
      setErr(e?.message || "Không tải được danh sách tài khoản.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!showCreate && changingId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setShowCreate(false); setChangingId(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCreate, changingId]);

  const openCreate = () => {
    setNewUsername(""); setNewPassword(""); setCreateErr(""); setShowCreate(true);
  };

  const submitCreate = async () => {
    if (!newUsername.trim()) { setCreateErr("Tên đăng nhập không được để trống."); return; }
    if (newPassword.length < 6) { setCreateErr("Mật khẩu tối thiểu 6 ký tự."); return; }
    setCreateBusy(true); setCreateErr("");
    try {
      await apiFetch("/api/auth/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newUsername.trim(), password: newPassword }),
      });
      setShowCreate(false);
      setMsg("Đã tạo tài khoản thành công.");
      await load();
    } catch (e: any) {
      setCreateErr(e?.message || "Tạo tài khoản thất bại.");
    } finally {
      setCreateBusy(false);
    }
  };

  const openChange = (id: string) => {
    setChangingId(id); setChangePassword(""); setChangeErr("");
  };

  const submitChange = async () => {
    if (!changingId) return;
    if (changePassword.length < 6) { setChangeErr("Mật khẩu tối thiểu 6 ký tự."); return; }
    setChangeBusy(true); setChangeErr("");
    try {
      await apiFetch(`/api/auth/users/${changingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: changePassword }),
      });
      setChangingId(null);
      setMsg("Đã đổi mật khẩu thành công.");
    } catch (e: any) {
      setChangeErr(e?.message || "Đổi mật khẩu thất bại.");
    } finally {
      setChangeBusy(false);
    }
  };

  const remove = async (u: AdminUser) => {
    if (!confirm(`Xóa tài khoản "${u.username}"? Thao tác không thể hoàn tác.`)) return;
    setMsg(""); setErr("");
    try {
      await apiFetch(`/api/auth/users/${u.id}`, { method: "DELETE" });
      setMsg(`Đã xóa tài khoản "${u.username}".`);
      await load();
    } catch (e: any) {
      setErr(e?.message || "Xóa tài khoản thất bại.");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1a1a1a]">Quản lý tài khoản</h1>
          <p className="mt-1 text-sm text-[#5f6b7a]">Tạo và quản lý tài khoản đăng nhập vào khu vực quản trị.</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2]">
          <Plus size={16} /> Thêm tài khoản
        </button>
      </div>

      {msg && <div className="mt-4 rounded border border-[#cde7d0] bg-[#f3fbf4] px-4 py-3 text-sm text-[#2e7d32]">{msg}</div>}
      {err && <div className="mt-4 rounded border border-[#f2caca] bg-[#fff5f5] px-4 py-3 text-sm text-[#c62828]">{err}</div>}

      {/* Ghi chú tài khoản env */}
      <div className="mt-4 rounded border border-[#e8f1fb] bg-[#f3f8fd] px-4 py-3 text-sm text-[#3a5a8a]">
        <strong>Tài khoản mặc định (env):</strong> Tài khoản <code>admin</code> từ biến môi trường <code>LOCAL_ADMIN_USERNAME</code> / <code>LOCAL_ADMIN_PASSWORD</code> luôn hoạt động và không xuất hiện trong danh sách này. Các tài khoản tạo tại đây sẽ đăng nhập được song song với tài khoản env.
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-[#d6dce5] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#f7f9fb] text-left text-[#555]">
            <tr>
              <th className="px-4 py-3 font-medium">Tên đăng nhập</th>
              <th className="px-4 py-3 font-medium">Vai trò</th>
              <th className="px-4 py-3 font-medium">Ngày tạo</th>
              <th className="px-4 py-3 font-medium w-[160px]">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-[#7a8694]">Đang tải...</td></tr>
            )}
            {!loading && users.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-[#7a8694]">Chưa có tài khoản nào. Chỉ có tài khoản env đang hoạt động.</td></tr>
            )}
            {users.map((u) => (
              <tr key={u.id} className="border-t border-[#eef2f6]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <User size={15} className="text-[#7a8694]" />
                    <span className="font-medium text-[#1a1a1a]">{u.username}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 rounded bg-[#e8f1fb] px-2 py-0.5 text-xs font-medium text-[#1565c0]">
                    <ShieldCheck size={12} /> {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#555]">
                  {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => openChange(u.id)} className="inline-flex items-center gap-1 rounded border border-[#d6dce5] px-2.5 py-1.5 text-xs text-[#555] hover:bg-[#eef2f6]" title="Đổi mật khẩu">
                      <KeyRound size={13} /> Đổi mật khẩu
                    </button>
                    <button onClick={() => remove(u)} className="rounded p-1.5 text-[#5f6b7a] hover:bg-[#fff1f1] hover:text-[#c62828]" title="Xóa">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal tạo tài khoản */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setShowCreate(false)} role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-[#1a1a1a]">Thêm tài khoản mới</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]"><X size={18} /></button>
            </div>
            {createErr && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{createErr}</div>}
            <div className="mt-4 space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Tên đăng nhập <span className="text-red-600">*</span></span>
                <input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  autoFocus
                  className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]"
                  placeholder="vd: nhanvien01"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Mật khẩu <span className="text-red-600">*</span></span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]"
                  placeholder="Tối thiểu 6 ký tự"
                />
              </label>
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={submitCreate} disabled={createBusy} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
                <Save size={15} /> {createBusy ? "Đang tạo..." : "Tạo tài khoản"}
              </button>
              <button onClick={() => setShowCreate(false)} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm hover:bg-[#f5f7fa]">
                <X size={15} /> Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal đổi mật khẩu */}
      {changingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setChangingId(null)} role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-[#1a1a1a]">Đổi mật khẩu</h3>
              <button type="button" onClick={() => setChangingId(null)} className="rounded p-1.5 text-[#666] hover:bg-[#f0f4f8]"><X size={18} /></button>
            </div>
            {changeErr && <div className="mt-3 rounded border border-[#f2caca] bg-[#fff5f5] px-3 py-2 text-sm text-[#c62828]">{changeErr}</div>}
            <div className="mt-4">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Mật khẩu mới <span className="text-red-600">*</span></span>
                <input
                  type="password"
                  value={changePassword}
                  onChange={(e) => setChangePassword(e.target.value)}
                  autoFocus
                  className="w-full rounded border border-[#d6dce5] px-3 py-2 outline-none focus:border-[#1565c0]"
                  placeholder="Tối thiểu 6 ký tự"
                />
              </label>
            </div>
            <div className="mt-5 flex gap-2">
              <button onClick={submitChange} disabled={changeBusy} className="inline-flex items-center gap-2 rounded bg-[#1565c0] px-4 py-2 text-sm font-medium text-white hover:bg-[#1976d2] disabled:opacity-60">
                <Save size={15} /> {changeBusy ? "Đang lưu..." : "Lưu mật khẩu"}
              </button>
              <button onClick={() => setChangingId(null)} className="inline-flex items-center gap-2 rounded border border-[#d6dce5] px-4 py-2 text-sm hover:bg-[#f5f7fa]">
                <X size={15} /> Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
