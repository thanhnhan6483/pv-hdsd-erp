import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import path from "node:path";

const scryptAsync = promisify(scrypt);

export interface AdminUser {
  id: string;
  username: string;
  passwordHash: string; // "salt:hash" hex
  role: "admin";
  createdAt: string;
  updatedAt: string;
}

const usersPath = path.join(process.cwd(), "data", "local", "users.json");

async function readUsers(): Promise<AdminUser[]> {
  try {
    return JSON.parse(await readFile(usersPath, "utf8")) as AdminUser[];
  } catch {
    return [];
  }
}

async function writeUsers(users: AdminUser[]): Promise<void> {
  const tmp = `${usersPath}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(users, null, 2), "utf8");
  await rename(tmp, usersPath);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hashHex] = stored.split(":");
  if (!salt || !hashHex) return false;
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  const storedBuf = Buffer.from(hashHex, "hex");
  if (hash.length !== storedBuf.length) return false;
  return timingSafeEqual(hash, storedBuf);
}

export async function getAllUsers(): Promise<Omit<AdminUser, "passwordHash">[]> {
  const users = await readUsers();
  return users.map(({ passwordHash: _ph, ...u }) => u);
}

export async function getUserByUsername(username: string): Promise<AdminUser | null> {
  const users = await readUsers();
  return users.find((u) => u.username.toLowerCase() === username.toLowerCase()) ?? null;
}

export async function createUser(username: string, password: string): Promise<Omit<AdminUser, "passwordHash">> {
  const users = await readUsers();
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error("Tên đăng nhập đã tồn tại.");
  }
  const now = new Date().toISOString();
  const user: AdminUser = {
    id: `u_${randomBytes(8).toString("hex")}`,
    username: username.trim(),
    passwordHash: await hashPassword(password),
    role: "admin",
    createdAt: now,
    updatedAt: now,
  };
  await writeUsers([...users, user]);
  const { passwordHash: _ph, ...safe } = user;
  return safe;
}

export async function updateUserPassword(id: string, newPassword: string): Promise<void> {
  const users = await readUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx < 0) throw new Error("Không tìm thấy tài khoản.");
  users[idx] = { ...users[idx], passwordHash: await hashPassword(newPassword), updatedAt: new Date().toISOString() };
  await writeUsers(users);
}

export async function deleteUser(id: string): Promise<void> {
  const users = await readUsers();
  await writeUsers(users.filter((u) => u.id !== id));
}
