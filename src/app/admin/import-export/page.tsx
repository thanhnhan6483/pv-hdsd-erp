"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ImportExportRedirectPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/admin/settings"); }, [router]);
  return <div className="text-sm text-[#5f6b7a]">Đang chuyển sang Cài đặt...</div>;
}
