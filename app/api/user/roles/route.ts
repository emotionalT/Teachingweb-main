import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const me = await getCurrentUser();

    if (!me) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const roles = await prisma.userRole.findMany({
      where: {
        userId: me.id,
        isActive: true,
      },
      select: {
        role: true,
        isPrimary: true,
      },
      orderBy: {
        isPrimary: "desc",
      },
    });

    return NextResponse.json({ roles });
  } catch (error) {
    console.error("获取用户角色失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
