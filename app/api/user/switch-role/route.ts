import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { updateSessionRole } from "@/lib/session";
import { getSecurityConfig } from "@/lib/auth-help";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const { role } = await request.json();

    if (!role || typeof role !== "string") {
      return NextResponse.json({ error: "角色参数无效" }, { status: 400 });
    }

    const userRole = await prisma.userRole.findFirst({
      where: {
        userId: user.id,
        role,
        isActive: true,
      },
    });

    if (!userRole) {
      return NextResponse.json({ error: "您没有该角色的权限" }, { status: 403 });
    }

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.userRole.updateMany({
        where: { userId: user.id },
        data: { isPrimary: false },
      });

      await tx.userRole.update({
        where: { id: userRole.id },
        data: { isPrimary: true },
      });
    });

    const securityConfig = await getSecurityConfig();
    await updateSessionRole(role, securityConfig.sessionTimeout);

    const roleHomePaths: Record<string, string> = {
      student: "/student/dashboard",
      parent: "/parent/dashboard",
      task_teacher: "/teacher/task",
      in_class_teacher: "/in-class-teacher/dashboard",
      admin: "/admin",
    };

    const redirectPath = roleHomePaths[role] || "/";

    return NextResponse.json({
      success: true,
      redirectPath,
    });
  } catch (error) {
    console.error("切换角色失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
