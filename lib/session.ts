/**
 * 加密 Session 管理
 *
 * 使用 AES-256-GCM 加密 session 数据，存储在 httpOnly cookie 中
 */

import { cookies } from "next/headers";
import crypto from "crypto";

// Session 数据结构
export interface SessionData {
  userId: string;
  activeRole: string;
  loginAt: number;      // 登录时间戳
  expiresAt: number;    // 过期时间戳
}

// Cookie 配置
const COOKIE_NAME = "__session";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

/**
 * 获取加密密钥
 */
function getSecretKey(): Buffer {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET 环境变量未设置");
  }
  // 使用 SHA-256 将任意长度密钥转换为 32 字节
  return crypto.createHash("sha256").update(secret).digest();
}

/**
 * 加密 session 数据
 */
export function encryptSession(data: SessionData): string {
  const key = getSecretKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const jsonData = JSON.stringify(data);
  let encrypted = cipher.update(jsonData, "utf8", "base64");
  encrypted += cipher.final("base64");

  const authTag = cipher.getAuthTag();

  // 格式: base64(iv) + "." + base64(authTag) + "." + base64(encrypted)
  return `${iv.toString("base64")}.${authTag.toString("base64")}.${encrypted}`;
}

/**
 * 解密 session 数据
 */
export function decryptSession(encrypted: string): SessionData | null {
  try {
    const key = getSecretKey();
    const parts = encrypted.split(".");

    if (parts.length !== 3) {
      return null;
    }

    const iv = Buffer.from(parts[0], "base64");
    const authTag = Buffer.from(parts[1], "base64");
    const encryptedData = parts[2];

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedData, "base64", "utf8");
    decrypted += decipher.final("utf8");

    return JSON.parse(decrypted) as SessionData;
  } catch {
    return null;
  }
}

/**
 * 创建新 session
 */
export async function createSession(
  userId: string,
  activeRole: string,
  sessionTimeoutMinutes: number = 60
): Promise<void> {
  const cookieStore = await cookies();
  const now = Date.now();
  const expiresAt = now + sessionTimeoutMinutes * 60 * 1000;

  const sessionData: SessionData = {
    userId,
    activeRole,
    loginAt: now,
    expiresAt,
  };

  const encrypted = encryptSession(sessionData);

  const isHttps = process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false;

  cookieStore.set(COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    maxAge: sessionTimeoutMinutes * 60,
    path: "/",
  });
}

/**
 * 获取当前 session
 * 返回 null 如果无效或已过期
 */
export async function getSession(): Promise<SessionData | null> {
  const cookieStore = await cookies();
  const encrypted = cookieStore.get(COOKIE_NAME)?.value;

  if (!encrypted) {
    return null;
  }

  const session = decryptSession(encrypted);

  if (!session) {
    return null;
  }

  // 检查是否过期
  if (Date.now() > session.expiresAt) {
    // Session 已过期，清除它
    await destroySession();
    return null;
  }

  return session;
}

/**
 * 销毁 session
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * 更新 session 中的 activeRole
 */
export async function updateSessionRole(
  newRole: string,
  sessionTimeoutMinutes: number = 60
): Promise<boolean> {
  const session = await getSession();

  if (!session) {
    return false;
  }

  // 创建新 session，保留原登录时间
  const cookieStore = await cookies();
  const now = Date.now();
  const expiresAt = now + sessionTimeoutMinutes * 60 * 1000;

  const newSessionData: SessionData = {
    userId: session.userId,
    activeRole: newRole,
    loginAt: session.loginAt,
    expiresAt,
  };

  const encrypted = encryptSession(newSessionData);

  const isHttps = process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false;

  cookieStore.set(COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    maxAge: sessionTimeoutMinutes * 60,
    path: "/",
  });

  return true;
}

/**
 * 刷新 session 过期时间
 */
export async function refreshSession(
  sessionTimeoutMinutes: number = 60
): Promise<boolean> {
  const session = await getSession();

  if (!session) {
    return false;
  }

  const cookieStore = await cookies();
  const now = Date.now();
  const expiresAt = now + sessionTimeoutMinutes * 60 * 1000;

  const newSessionData: SessionData = {
    ...session,
    expiresAt,
  };

  const encrypted = encryptSession(newSessionData);

  const isHttps = process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false;

  cookieStore.set(COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    maxAge: sessionTimeoutMinutes * 60,
    path: "/",
  });

  return true;
}
