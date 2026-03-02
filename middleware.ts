/**
 * Next.js Middleware - 统一路由保护
 *
 * 功能：
 * 1. 公开路由放行
 * 2. 验证加密 session（使用 Web Crypto API）
 * 3. 角色区域隔离
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Session 配置
const COOKIE_NAME = "__session";

interface SessionData {
  userId: string;
  activeRole: string;
  loginAt: number;
  expiresAt: number;
}

// 公开路由（无需登录）
const publicRoutes = [
  "/login",
  "/activate",
  "/register/parent",
  "/forgot-password",
  "/reset-password",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/activate",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/register/parent",
  "/api/public/login-stats",
  "/about",
  "/features",
  "/help",
];

// 公开路由前缀
const publicPrefixes = [
  "/_next",
  "/favicon.ico",
  "/images",
  "/uploads",
  "/api/files",  // 文件服务 API（公开访问）
];

// 角色与允许访问的路由区域映射
const roleRouteMap: Record<string, string[]> = {
  admin: ["/admin"],
  task_teacher: ["/teacher"],
  in_class_teacher: ["/in-class-teacher"],
  student: ["/student"],
  parent: ["/parent"],
};

// 角色首页映射
const roleHomeMap: Record<string, string> = {
  admin: "/admin",
  task_teacher: "/teacher/task",
  in_class_teacher: "/in-class-teacher/dashboard",
  student: "/student/dashboard",
  parent: "/parent/dashboard",
};

/**
 * 使用 Web Crypto API 生成密钥
 */
async function getSecretKey(): Promise<CryptoKey> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET not configured");
  }

  // 将 secret 转换为 key
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);

  // 使用 SHA-256 哈希生成 256 位密钥
  const hashBuffer = await crypto.subtle.digest("SHA-256", keyData);

  return crypto.subtle.importKey(
    "raw",
    hashBuffer,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );
}

/**
 * Base64 解码（兼容 Edge Runtime）
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * 解密 session（使用 Web Crypto API）
 */
async function decryptSessionFromCookie(encrypted: string): Promise<SessionData | null> {
  try {
    const key = await getSecretKey();
    const parts = encrypted.split(".");

    if (parts.length !== 3) {
      return null;
    }

    const iv = new Uint8Array(base64ToArrayBuffer(parts[0]));
    const authTag = new Uint8Array(base64ToArrayBuffer(parts[1]));
    const encryptedData = new Uint8Array(base64ToArrayBuffer(parts[2]));

    // AES-GCM 需要将 authTag 附加到加密数据末尾
    const combined = new Uint8Array(encryptedData.length + authTag.length);
    combined.set(encryptedData);
    combined.set(authTag, encryptedData.length);

    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv,
      },
      key,
      combined
    );

    const decoder = new TextDecoder();
    const jsonString = decoder.decode(decrypted);
    return JSON.parse(jsonString) as SessionData;
  } catch {
    return null;
  }
}

/**
 * 检查路径是否匹配公开路由
 */
function isPublicRoute(pathname: string): boolean {
  if (publicRoutes.includes(pathname)) {
    return true;
  }

  for (const prefix of publicPrefixes) {
    if (pathname.startsWith(prefix)) {
      return true;
    }
  }

  if (pathname === "/") {
    return true;
  }

  return false;
}

/**
 * 检查用户是否有权访问该路径
 */
function canAccessPath(pathname: string, activeRole: string): boolean {
  // API 路由特殊处理
  if (pathname.startsWith("/api/")) {
    // 管理员 API
    if (pathname.startsWith("/api/admin/")) {
      return activeRole === "admin";
    }
    // 老师 API
    if (pathname.startsWith("/api/teacher/")) {
      return activeRole === "task_teacher" || activeRole === "admin";
    }
    // 随堂教师 API
    if (pathname.startsWith("/api/in-class-teacher/")) {
      return activeRole === "in_class_teacher" || activeRole === "admin";
    }
    // 学生 API
    if (pathname.startsWith("/api/student/")) {
      return activeRole === "student";
    }
    // 家长 API
    if (pathname.startsWith("/api/parent/")) {
      return activeRole === "parent";
    }
    // 通用 API（/api/user, /api/me 等）
    return true;
  }

  // 页面路由
  const allowedPaths = roleRouteMap[activeRole];
  if (!allowedPaths) {
    return false;
  }

  for (const allowedPath of allowedPaths) {
    if (pathname.startsWith(allowedPath)) {
      return true;
    }
  }

  // 通用页面（如 /change-password, /select-role, /settings）
  if (pathname === "/change-password" || pathname === "/select-role" || pathname === "/settings") {
    return true;
  }

  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(COOKIE_NAME)?.value;

  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const session = await decryptSessionFromCookie(sessionCookie);

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(COOKIE_NAME);
    return response;
  }

  if (Date.now() > session.expiresAt) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    loginUrl.searchParams.set("expired", "1");
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(COOKIE_NAME);
    return response;
  }

  const { activeRole } = session;

  if (!canAccessPath(pathname, activeRole)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "没有权限访问此资源" },
        { status: 403 }
      );
    }

    const homePath = roleHomeMap[activeRole] || "/";
    return NextResponse.redirect(new URL(homePath, request.url));
  }

  return NextResponse.next();
}

// 配置 middleware 匹配的路径
export const config = {
  matcher: [
    /*
     * 匹配所有路径，除了：
     * - _next/static (静态文件)
     * - _next/image (图片优化)
     * - favicon.ico
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
