import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logUserEnable } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { error: "请提供用户ID" },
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

    if (user.status !== "disabled") {
      return NextResponse.json(
        { error: "用户未被禁用" },
        { status: 400 }
      );
    }

    // 启用用户
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 更新用户状态
      await tx.user.update({
        where: { id: userId },
        data: {
          status: "active",
          disabledAt: null,
          disabledReason: null,
        },
      });

      // 解冻家长绑定关系（如果是学生）
      await tx.parentChild.updateMany({
        where: {
          childId: userId,
          status: "frozen",
          frozenReason: { contains: "学生账号被禁用" },
        },
        data: {
          status: "active",
          frozenAt: null,
          frozenReason: null,
        },
      });

      // 解冻家长的绑定关系（如果是家长）
      if (user.parent) {
        await tx.parentChild.updateMany({
          where: {
            parentId: user.parent.id,
            status: "frozen",
            frozenReason: { contains: "家长账号被禁用" },
          },
          data: {
            status: "active",
            frozenAt: null,
            frozenReason: null,
          },
        });
      }
    });

    // 记录审计日志
    await logUserEnable(admin.id, admin.email, userId, user.email, ip);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("启用用户失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
