"use client";
import { useEffect, useState } from "react";
import { db } from "./db";
import { isWorkspaceSeeded, seedWorkspace } from "./repo";
import type { Company, MenuData, Article } from "@/lib/data/types";

export function useWorkspaceSeed() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const seeded = await isWorkspaceSeeded();
        if (!seeded) {
          const res = await fetch("/api/workspace/seed");
          if (!res.ok) throw new Error("Không tải được dữ liệu khởi tạo");
          const data = await res.json();
          await seedWorkspace(data);
        }
        if (!cancelled) setReady(true);
      } catch (e: any) {
        console.error(e);
        if (!cancelled) { setError(e?.message || "Lỗi khởi tạo workspace"); setReady(true); }
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return { ready, error };
}
