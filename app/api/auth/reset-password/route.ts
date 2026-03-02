/**
 * 重置密码 API
 *
 * GET /api/auth/reset-password?token=xxx - 验证令牌
 * POST /api/auth/reset-password - 重置密码
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setUserSession } from "@/lib/auth-help";

// 角色首页映射
const roleHomeMap: Record<string, string> = {
  admin: "/admin/dashboard",
  task_teacher: "/teacher/task",
  in_class_teacher: "/in-class-teacher/dashboard",
  student: "/student/dashboard",
  parent: "/parent/dashboard",
};

/**
 * GET - 验证重置令牌
 */
export async function GET(request: NextRequest) {
  try {
    const token = request.nextUrl.searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { error: "缺少重置令牌" },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: token,
        passwordResetTokenExpiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        email: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "重置链接无效或已过期" },
        { status: 400 }
      );
    }

    // 返回脱敏后的邮箱
    const maskedEmail = maskEmail(user.email);

    return NextResponse.json({
      valid: true,
      email: maskedEmail,
    });
  } catch (error) {
    console.error("验证重置令牌失败:", error);
    return NextResponse.json(
      { error: "验证失败" },
      { status: 500 }
    );
  }
}

/**
 * POST - 重置密码
 */
export async function POST(request: NextRequest) {
  try {
    const { token, password } = await request.json();

    if (!token || !password) {
      return NextResponse.json(
        { error: "缺少必要参数" },
        { status: 400 }
      );
    }

    // 验证密码强度
    if (password.length < 6) {
      return NextResponse.json(
        { error: "密码长度至少6位" },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: token,
        passwordResetTokenExpiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        email: true,
        roles: {
          where: { isActive: true },
          select: { role: true, isPrimary: true },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "重置链接无效或已过期" },
        { status: 400 }
      );
    }

    // 哈希密码
    const hashedPassword = await bcrypt.hash(password, 10);

    // 更新用户
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetTokenExpiresAt: null,
      },
    });

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        category: "auth",
        action: "password_reset",
        targetType: "User",
        targetId: user.id,
        targetEmail: user.email,
        description: "密码重置成功",
        severity: "info",
        success: true,
      },
    });

    // 获取主要角色
    const primaryRole = user.roles.find((r: typeof user.roles[number]) => r.isPrimary) || user.roles[0];
    const role = primaryRole?.role || "";

    // 创建 session
    await setUserSession(user.id, role);

    return NextResponse.json({
      success: true,
      redirectPath: roleHomeMap[role] || "/",
    });
  } catch (error) {
    console.error("重置密码失败:", error);
    return NextResponse.json(
      { error: "重置失败" },
      { status: 500 }
    );
  }
}

/**
 * 脱敏邮箱
 */
function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;

  let maskedLocal: string;
  if (local.length <= 2) {
    maskedLocal = local[0] + "*";
  } else if (local.length <= 4) {
    maskedLocal = local[0] + "*".repeat(local.length - 2) + local[local.length - 1];
  } else {
    maskedLocal = local.slice(0, 2) + "*".repeat(Math.min(local.length - 4, 4)) + local.slice(-2);
  }

  return `${maskedLocal}@${domain}`;
}
