import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logUserDisable } from "@/lib/audit";
import { sendAccountDisabledEmail } from "@/lib/email";
import { getCurrentAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { userId, reason } = await request.json();

    if (!userId || !reason) {
      return NextResponse.json(
        { error: "请提供用户ID和禁用原因" },
        { status: 400 }
      );
    }

    // 不能禁用自己
    if (userId === admin.id) {
      return NextResponse.json(
        { error: "不能禁用自己的账号" },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { parent: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 禁用用户
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 更新用户状态
      await tx.user.update({
        where: { id: userId },
        data: {
          status: "disabled",
          disabledAt: new Date(),
          disabledReason: reason,
        },
      });

      // 如果是学生被禁用，冻结家长绑定关系
      const parentBindings = await tx.parentChild.findMany({
        where: { childId: userId, status: "active" },
      });

      if (parentBindings.length > 0) {
        await tx.parentChild.updateMany({
          where: { childId: userId, status: "active" },
          data: {
            status: "frozen",
            frozenAt: new Date(),
            frozenReason: `学生账号被禁用: ${reason}`,
          },
        });
      }

      // 如果是家长被禁用，冻结其所有绑定关系
      if (user.parent) {
        await tx.parentChild.updateMany({
          where: { parentId: user.parent.id, status: "active" },
          data: {
            status: "frozen",
            frozenAt: new Date(),
            frozenReason: `家长账号被禁用: ${reason}`,
          },
        });
      }
    });

    // 发送通知邮件
    await sendAccountDisabledEmail(user.email, user.name || user.email, reason);

    // 记录审计日志
    await logUserDisable(admin.id, admin.email, userId, user.email, reason, ip);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("禁用用户失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
