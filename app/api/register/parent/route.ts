/**
 * 家长注册 API（通过邀请码）
 *
 * GET /api/register/parent?code=xxx - 验证邀请码，返回学生信息
 * POST /api/register/parent - 注册家长账号并绑定孩子
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { setUserSession } from "@/lib/auth-help";

/**
 * GET - 验证邀请码
 */
export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code");

    if (!code) {
      return NextResponse.json(
        { error: "缺少邀请码" },
        { status: 400 }
      );
    }

    const invitation = await prisma.parentInvitation.findFirst({
      where: {
        code: code.toUpperCase(),
        status: "active",
        expiresAt: { gt: new Date() },
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            student: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "邀请码无效或已过期" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      studentName: invitation.student.student?.name || invitation.student.name || "学生",
    });
  } catch (error) {
    console.error("验证邀请码失败:", error);
    return NextResponse.json(
      { error: "验证失败" },
      { status: 500 }
    );
  }
}

/**
 * POST - 注册家长账号
 */
export async function POST(request: NextRequest) {
  try {
    const { code, name, email, password } = await request.json();

    if (!code || !name || !email || !password) {
      return NextResponse.json(
        { error: "请填写所有必填信息" },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "邮箱格式无效" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "密码长度至少6位" },
        { status: 400 }
      );
    }

    const invitation = await prisma.parentInvitation.findFirst({
      where: {
        code: code.toUpperCase(),
        status: "active",
        expiresAt: { gt: new Date() },
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "邀请码无效或已过期" },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          error: "该邮箱已注册",
          existingAccount: true,
        },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const newUser = await tx.user.create({
        data: {
          email,
          name: name.trim(),
          password: hashedPassword,
          status: "active",
          activatedAt: new Date(),
        },
      });

      const parent = await tx.parent.create({
        data: {
          name: name.trim(),
          email,
          user: { connect: { id: newUser.id } },
        },
      });

      await tx.user.update({
        where: { id: newUser.id },
        data: { parentId: parent.id },
      });

      await tx.userRole.create({
        data: {
          userId: newUser.id,
          role: "parent",
          isPrimary: true,
          isActive: true,
        },
      });

      await tx.parentChild.create({
        data: {
          parentId: parent.id,
          childId: invitation.studentId,
          status: "active",
        },
      });

      await tx.parentInvitation.update({
        where: { id: invitation.id },
        data: {
          status: "used",
          usedAt: new Date(),
          usedById: newUser.id,
        },
      });

      return { newUser, parent };
    });

    await prisma.auditLog.create({
      data: {
        actorId: result.newUser.id,
        actorEmail: email,
        category: "user",
        action: "create",
        targetType: "User",
        targetId: result.newUser.id,
        targetEmail: email,
        description: `家长注册并绑定孩子：${name.trim()}`,
        details: JSON.stringify({
          invitationCode: code,
          childId: invitation.studentId,
        }),
        severity: "info",
        success: true,
      },
    });

    await setUserSession(result.newUser.id, "parent");

    return NextResponse.json({
      success: true,
      redirectPath: "/parent/dashboard",
    });
  } catch (error) {
    console.error("家长注册失败:", error);
    return NextResponse.json(
      { error: "注册失败" },
      { status: 500 }
    );
  }
}
