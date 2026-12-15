import Dexie, { type Table } from "dexie";
import type { Company, MenuData, Article, ImageBlobRecord } from "@/lib/data/types";

export class HdsdDB extends Dexie {
  companies!: Table<Company, string>;
  menus!: Table<MenuData, string>; // key companyId
  articles!: Table<Article, string>; // key id
  images!: Table<ImageBlobRecord, string>; // key path
  attachments!: Table<ImageBlobRecord, string>; // key path (PDF/Word đính kèm)
  meta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super("hdsd-workspace");
    this.version(1).stores({
      companies: "id, slug, order, status",
      menus: "companyId",
      articles: "id, companyId, slug, menuId, status, order, updatedAt",
      images: "path, companyId, articleId",
      meta: "key",
    });
    this.version(2).stores({
      attachments: "path, companyId, articleId",
    });
  }
}

export const db = new HdsdDB();
