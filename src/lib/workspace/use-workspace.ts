"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function useWorkspaceSeed() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/backend/auth/me", { cache: "no-store" });
        if (res.status === 401) {
          if (!cancelled) router.replace("/login");
          return;
        }
        if (!res.ok) {
          throw new Error("Không thể khởi tạo dữ liệu JSON cục bộ.");
        }
        if (!cancelled) setReady(true);
      } catch (e: any) {
        console.error(e);
        if (!cancelled) {
          setError(e?.message || "Lỗi khởi tạo dữ liệu cục bộ.");
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return { ready, error };
}
