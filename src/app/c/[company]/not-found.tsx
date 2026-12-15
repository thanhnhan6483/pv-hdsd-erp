import Link from "next/link";

export default function CompanyNotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#1565c0]">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#1a1a1a]">Không tìm thấy nội dung</h1>
        <p className="mt-3 text-[#5f6b7a]">Bài viết hoặc đường dẫn này không tồn tại trong công ty đã chọn.</p>
        <Link href="/" className="mt-6 inline-block rounded bg-[#1565c0] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1976d2] hover:no-underline">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
