"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ArticlesRedirectPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/admin/menus"); }, [router]);
  return <div className="text-sm text-[#5f6b7a]">Đang chuyển sang Quản lý menu...</div>;
}
