import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET - 获取当前用户资料
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const fullUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      roles: {
        where: { isActive: true },
        select: { role: true },
      },
    },
  });

  if (!fullUser) {
    return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    user: {
      id: fullUser.id,
      email: fullUser.email,
      name: fullUser.name,
      avatarUrl: fullUser.avatarUrl,
      roles: fullUser.roles.map(r => r.role),
    },
  });
}

// PATCH - 更新用户资料
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  try {
    const { name } = await request.json();

    // 验证名称
    if (name !== undefined) {
      if (typeof name !== "string") {
        return NextResponse.json({ error: "姓名格式错误" }, { status: 400 });
      }
      if (name.length > 50) {
        return NextResponse.json({ error: "姓名不能超过50个字符" }, { status: 400 });
      }
    }

    // 更新用户信息
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: name !== undefined ? name || null : undefined,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
      },
    });

    return NextResponse.json({
      ok: true,
      user: updated,
    });
  } catch (error) {
    console.error("更新用户资料失败:", error);
    return NextResponse.json({ error: "更新失败" }, { status: 500 });
  }
}
