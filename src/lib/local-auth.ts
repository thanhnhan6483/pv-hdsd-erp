import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

interface LocalSession {
  token: string;
  username: string;
  createdAt: string;
}

const sessionPath = path.join(process.cwd(), "data", ".local-session.json");

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

export function getLocalCredentials(): { username: string; password: string } | null {
  const username = process.env.LOCAL_ADMIN_USERNAME || (process.env.NODE_ENV === "development" ? "admin" : "");
  const password = process.env.LOCAL_ADMIN_PASSWORD || (process.env.NODE_ENV === "development" ? "admin123" : "");
  return username && password ? { username, password } : null;
}

/** Kiểm tra thông tin đăng nhập: ưu tiên users.json, sau đó fallback về env/mặc định. */
export async function verifyLogin(username: string, password: string): Promise<boolean> {
  const { getUserByUsername, verifyPassword } = await import("@/lib/user-store");
  const user = await getUserByUsername(username);
  if (user) {
    return verifyPassword(password, user.passwordHash);
  }
  // Fallback về tài khoản env
  const creds = getLocalCredentials();
  return !!(creds && username === creds.username && password === creds.password);
}

async function readSession(): Promise<LocalSession | null> {
  try {
    return JSON.parse(await readFile(sessionPath, "utf8")) as LocalSession;
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}

export async function createLocalSession(username: string): Promise<string> {
  const token = `1|${randomBytes(32).toString("base64url")}`;
  const session: LocalSession = { token, username, createdAt: new Date().toISOString() };
  const temporaryPath = `${sessionPath}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(session), "utf8");
  await rename(temporaryPath, sessionPath);
  return token;
}

export async function isLocalSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const session = await readSession();
  return session?.token === token;
}

export async function getLocalSessionUsername(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const session = await readSession();
  return session?.token === token ? session.username : null;
}

export async function clearLocalSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const session = await readSession();
  if (session?.token === token) {
    await rm(sessionPath, { force: true });
  }
}
