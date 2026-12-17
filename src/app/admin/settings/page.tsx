export default function SettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-[#1a1a1a]">Cài đặt</h1>
      <p className="mt-1 text-sm text-[#5f6b7a]">Thông tin cấu hình hệ thống Frontend &amp; Backend Laravel.</p>

      <div className="mt-6 space-y-5">
        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Thông tin hệ thống</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-[#7a8694]">Tên hệ thống</dt><dd className="font-medium text-[#333]">HDSD – Hệ thống hướng dẫn sử dụng phần mềm</dd></div>
            <div><dt className="text-[#7a8694]">Phiên bản</dt><dd className="font-medium text-[#333]">2.0.0 (Laravel API + MySQL)</dd></div>
            <div><dt className="text-[#7a8694]">Frontend</dt><dd className="font-medium text-[#333]">Next.js (App Router) + TypeScript + Tailwind</dd></div>
            <div><dt className="text-[#7a8694]">Backend &amp; Lưu trữ</dt><dd className="font-medium text-[#333]">Laravel 13 API + Sanctum + MySQL + Laravel Storage</dd></div>
          </dl>
        </div>

        <div className="rounded-lg border border-[#d6dce5] bg-white p-5">
          <h2 className="text-base font-semibold text-[#1a1a1a]">Biến môi trường kết nối</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#444]">
            <li>Frontend: cấu hình <code>LARAVEL_API_URL</code> trong <code>.env.local</code> (mặc định <code>http://127.0.0.1:8000</code>).</li>
            <li>Backend Laravel: cấu hình MySQL trong <code>.env</code> (local mặc định <code>be_huong_dan_erp</code>).</li>
            <li>Reset dữ liệu mẫu bất kỳ lúc nào: chạy <code>php artisan migrate:fresh --seed</code> hoặc bấm nút khôi phục trong trang Nhập / Xuất.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
