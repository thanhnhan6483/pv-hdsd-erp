import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tài liệu HDSD phần mềm",
  description: "Hệ thống hướng dẫn sử dụng phần mềm đa khách hàng",
  icons: {
    icon: "/logo-pv.png",
    shortcut: "/logo-pv.png",
    apple: "/logo-pv.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-white text-[#333]">{children}</body>
    </html>
  );
}
