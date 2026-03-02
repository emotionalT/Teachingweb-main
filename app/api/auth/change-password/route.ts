/**
 * 修改密码 API
 *
 * POST /api/auth/change-password
 * Body: { currentPassword?, newPassword }
 *
 * 如果用户有 mustChangePassword 标志，可以不提供 currentPassword
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "未登录" },
        { status: 401 }
      );
    }

    const { currentPassword, newPassword } = await request.json();

    if (!newPassword) {
      return NextResponse.json(
        { error: "请输入新密码" },
        { status: 400 }
      );
    }

    // 验证新密码强度
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "新密码长度至少6位" },
        { status: 400 }
      );
    }

    // 获取用户完整信息
    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        password: true,
        mustChangePassword: true,
      },
    });

    if (!fullUser) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 如果不是强制改密，需要验证当前密码
    if (!fullUser.mustChangePassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: "请输入当前密码" },
          { status: 400 }
        );
      }

      if (!fullUser.password) {
        return NextResponse.json(
          { error: "账号密码未设置" },
          { status: 400 }
        );
      }

      const isValid = await bcrypt.compare(currentPassword, fullUser.password);
      if (!isValid) {
        return NextResponse.json(
          { error: "当前密码错误" },
          { status: 401 }
        );
      }
    }

    // 哈希新密码
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 更新用户
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false, // 清除强制改密标志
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
        description: fullUser.mustChangePassword ? "首次登录修改密码" : "修改密码",
        severity: "info",
        success: true,
      },
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error("修改密码失败:", error);
    return NextResponse.json(
      { error: "修改失败" },
      { status: 500 }
    );
  }
}
