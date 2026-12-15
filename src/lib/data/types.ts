export type CompanyStatus = "active" | "hidden";

export interface Company {
  id: string;
  slug: string;
  name: string;
  description: string;
  logo?: string;
  status: CompanyStatus;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type MenuNodeType = "toc" | "group" | "article";

export interface MenuNodeBase {
  id: string;
  type: MenuNodeType;
  title: string;
  slug: string;
  order: number;
  hidden?: boolean;
}

export interface TocNode extends MenuNodeBase {
  type: "toc";
}

export interface GroupNode extends MenuNodeBase {
  type: "group";
  children: MenuNode[];
}

export interface ArticleNode extends MenuNodeBase {
  type: "article";
  articleId: string;
}

export type MenuNode = TocNode | GroupNode | ArticleNode;

export interface MenuData {
  companyId: string;
  items: MenuNode[];
}

export type ArticleStatus = "draft" | "published" | "hidden";

export interface ArticleImage {
  id: string;
  name: string;
  path: string; // /uploads/<company>/<article>/file.png
  size?: number;
}

export interface ArticleAttachment {
  id: string;
  name: string;
  path: string; // /uploads/<company>/<article>/attachments/file.pdf
  size?: number;
  mime?: string;
}

export interface Article {
  id: string;
  companyId: string;
  menuId: string; // id of menu node (group/article node) containing it
  title: string;
  slug: string;
  description: string;
  status: ArticleStatus;
  order: number;
  content: Record<string, unknown>; // Tiptap/ProseMirror JSON
  images: ArticleImage[];
  attachments?: ArticleAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface CompaniesFile {
  companies: Company[];
}

export interface ArticlesFile {
  articles: Article[];
}

export interface WorkspaceData {
  companies: Company[];
  menus: Record<string, MenuData>; // key companyId
  articles: Record<string, Article[]>; // key companyId
  imageBlobs: Record<string, ImageBlobRecord>; // key path
  attachmentBlobs?: Record<string, ImageBlobRecord>; // key path (PDF/Word đính kèm)
}

export interface ImageBlobRecord {
  path: string; // /uploads/company/article/name
  companyId: string;
  articleId: string;
  name: string;
  blob: Blob;
  updatedAt: string;
}
