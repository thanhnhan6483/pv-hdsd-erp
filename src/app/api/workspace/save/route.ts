import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import fs from "fs/promises";
import path from "path";


export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const manifestStr = form.get("manifest");
    if (typeof manifestStr !== "string") {
      return NextResponse.json({ error: "Missing manifest" }, { status: 400 });
    }
    const manifest = JSON.parse(manifestStr) as {
      companies?: any[];
      menus?: Record<string, any>;
      articles?: Record<string, any[]>;
      deletedFiles?: string[];
      deletedDirs?: string[];
    };
    const root = process.cwd();
    const uploadsRoot = path.join(root, "public", "uploads");
    const safeUploadPath = (p: string): string | null => {
      const rel = p.replace(/^\/+/, "").replace(/^public\//, "");
      const abs = path.join(root, "public", rel);
      if (abs !== uploadsRoot && abs.startsWith(uploadsRoot + path.sep)) return abs;
      return null;
    };

    await fs.mkdir(path.join(root, "data", "companies"), { recursive: true });
    await fs.writeFile(
      path.join(root, "data", "companies.json"),
      JSON.stringify({ companies: manifest.companies || [] }, null, 2),
      "utf8",
    );

    for (const company of manifest.companies || []) {
      const dir = path.join(root, "data", "companies", company.id);
      await fs.mkdir(dir, { recursive: true });
      const menu = (manifest.menus || {})[company.id] || { companyId: company.id, items: [] };
      const articles = (manifest.articles || {})[company.id] || [];
      await fs.writeFile(path.join(dir, "menu.json"), JSON.stringify(menu, null, 2), "utf8");
      await fs.writeFile(path.join(dir, "articles.json"), JSON.stringify({ articles }, null, 2), "utf8");
    }

    // Tập file hợp lệ còn sót lại sau lần sync này: ảnh/file được gửi kèm + ảnh/file còn nằm trong articles.
    const expectedImages = new Set<string>();
    for (const arts of Object.values(manifest.articles || {})) {
      for (const a of arts || []) {
        for (const img of a?.images || []) if (img?.path) expectedImages.add(img.path as string);
        for (const att of a?.attachments || []) if (att?.path) expectedImages.add(att.path as string);
      }
    }

    let imagesWritten = 0;
    for (const [key, value] of form.entries()) {
      if (!key.startsWith("image:") && !key.startsWith("attachment:")) continue;
      const imgPath = key.slice(key.indexOf(":") + 1); // /uploads/...
      if (!(value instanceof File)) continue;
      const abs = safeUploadPath(imgPath);
      if (!abs) continue;
      expectedImages.add(imgPath);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      const buf = Buffer.from(await value.arrayBuffer());
      await fs.writeFile(abs, buf);
      imagesWritten++;
    }

    // Xóa ảnh/file đính kèm của bài viết/nội dung đã bị xóa trong workspace.
    let imagesRemoved = 0;
    for (const p of manifest.deletedFiles || []) {
      const abs = safeUploadPath(p);
      if (!abs) continue;
      await fs.rm(abs, { force: true });
      imagesRemoved++;
    }
    // Xóa hẳn thư mục ảnh của các bài viết đã bị xóa (mặc định kèm theo).
    for (const d of manifest.deletedDirs || []) {
      const abs = safeUploadPath(d);
      if (!abs) continue;
      await fs.rm(abs, { force: true, recursive: true });
    }

    // Dọn file rác trong các thư mục ảnh còn được tham chiếu: file không còn thuộc bất kỳ bài viết nào sẽ bị xóa.
    const refDirs = new Set<string>();
    for (const p of expectedImages) {
      const abs = safeUploadPath(p);
      if (abs) refDirs.add(path.dirname(abs));
    }
    for (const dir of refDirs) {
      let entries: string[] = [];
      try { entries = await fs.readdir(dir); } catch { continue; }
      for (const name of entries) {
        const abs = path.join(dir, name);
        let stat: Awaited<ReturnType<typeof fs.stat>> | null = null;
        try { stat = await fs.stat(abs); } catch { continue; }
        if (!stat.isFile()) continue;
        const rel = "/" + path.relative(path.join(root, "public"), abs).split(path.sep).join("/");
        if (!expectedImages.has(rel)) {
          await fs.rm(abs, { force: true });
          imagesRemoved++;
        }
      }
    }
    // Xóa các thư mục uploads trống còn lại sau khi dọn ảnh.
    const cleanupEmptyDirs = async (dir: string) => {
      let entries: string[] = [];
      try { entries = await fs.readdir(dir); } catch { return; }
      for (const name of entries) {
        const abs = path.join(dir, name);
        let stat: Awaited<ReturnType<typeof fs.stat>> | null = null;
        try { stat = await fs.stat(abs); } catch { continue; }
        if (stat.isDirectory()) await cleanupEmptyDirs(abs);
      }
      try {
        const after = await fs.readdir(dir);
        if (!after.length && dir !== uploadsRoot) await fs.rmdir(dir);
      } catch { /* ignore */ }
    };
    await cleanupEmptyDirs(uploadsRoot);

    revalidatePath("/", "layout");

    return NextResponse.json({ ok: true, companies: (manifest.companies || []).length, imagesWritten, imagesRemoved });

  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Save failed" }, { status: 500 });
  }
}
