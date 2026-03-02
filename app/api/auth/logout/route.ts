/**
 * 登出 API
 *
 * POST /api/auth/logout
 */

import { NextResponse } from "next/server";
import { clearUserSession } from "@/lib/auth-help";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  try {
    const user = await getCurrentUser();

    // 记录登出审计日志
    if (user) {
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          category: "auth",
          action: "logout",
          description: "用户登出",
          severity: "info",
          success: true,
        },
      });
    }

    // 清除 session
    await clearUserSession();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("登出失败:", error);
    // 即使出错也尝试清除 session
    try {
      await clearUserSession();
    } catch {
      // ignore
    }
    return NextResponse.json({ success: true });
  }
}
