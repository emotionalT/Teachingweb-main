/**
 * 忘记密码 API
 *
 * POST /api/auth/forgot-password
 * Body: { email }
 *
 * 注意：无论邮箱是否存在都返回成功（防止邮箱枚举攻击）
 */

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { sendPasswordResetEmail } from "@/lib/email";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "请输入邮箱" },
        { status: 400 }
      );
    }

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "邮箱格式无效" },
        { status: 400 }
      );
    }

    // 查找用户（不管是否找到都返回成功）
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        status: true,
      },
    });

    // 用户存在且状态正常时发送邮件
    if (user && user.status === "active") {
      // 生成重置令牌
      const resetToken = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1小时后过期

      // 保存令牌
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: resetToken,
          passwordResetTokenExpiresAt: expiresAt,
        },
      });

      // 发送邮件
      try {
        await sendPasswordResetEmail(
          user.email,
          user.name || "",
          resetToken
        );
      } catch (emailError) {
        console.error("发送密码重置邮件失败:", emailError);
        // 即使邮件发送失败也不返回错误（安全考虑）
      }

      // 记录审计日志
      await prisma.auditLog.create({
        data: {
          actorEmail: user.email,
          category: "auth",
          action: "password_reset",
          targetType: "User",
          targetId: user.id,
          targetEmail: user.email,
          description: "请求重置密码",
          severity: "info",
          success: true,
        },
      });
    }

    // 无论是否找到用户都返回相同响应
    return NextResponse.json({
      success: true,
      message: "如果该邮箱已注册，您将收到密码重置链接",
    });
  } catch (error) {
    console.error("请求密码重置失败:", error);
    return NextResponse.json(
      { error: "请求失败，请稍后再试" },
      { status: 500 }
    );
  }
}
