export default function SettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Cài đặt</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Cấu hình hệ thống (giai đoạn đầu).</p>

      <div className="mt-6 space-y-5">
        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Thông tin hệ thống</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-[#7a8694]">Tên hệ thống</dt><dd className="font-medium text-[#333]">HDSD – Hệ thống hướng dẫn sử dụng phần mềm</dd></div>
            <div><dt className="text-[#7a8694]">Phiên bản</dt><dd className="font-medium text-[#333]">1.0.0 (Phase 1)</dd></div>
            <div><dt className="text-[#7a8694]">Nền tảng</dt><dd className="font-medium text-[#333]">Next.js (App Router) + TypeScript + Tailwind</dd></div>
            <div><dt className="text-[#7a8694]">Lưu trữ</dt><dd className="font-medium text-[#333]">JSON trong repo (public) + IndexedDB (workspace admin)</dd></div>
          </dl>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Định hướng nâng cấp (Phase 2/3)</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#444]">
            <li>Đăng nhập quản trị, phân quyền theo công ty.</li>
            <li>Tích hợp GitHub API / Backend API để lưu trực tiếp (thay xuất/nhập thủ công).</li>
            <li>Quản lý phiên bản bài viết, lịch sử chỉnh sửa, duyệt xuất bản.</li>
            <li>Đính kèm file, thống kê lượt xem.</li>
          </ul>
          <p className="mt-3 text-xs text-[#7a8694]">Kiến trúc hiện tại tách lớp dữ liệu (types/repo) để có thể thay nguồn lưu trữ mà không viết lại UI.</p>
        </div>

        <div className="rounded-lg border border-[#fde7b0] bg-[#fffaf0] p-5 text-sm text-[#7a5a00]">
          <b>Bảo mật (Phase 1):</b> Hệ thống hiện chưa có đăng nhập/xác thực. Việc tách theo URL (<code>/c/&lt;slug&gt;</code>) chỉ là phân tách giao diện hiển thị, không phải cơ chế bảo mật dữ liệu tuyệt đối. Không đưa thông tin bí mật (token, key) vào mã frontend.
        </div>
      </div>
    </div>
  );
}
