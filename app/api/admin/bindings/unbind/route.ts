import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { logBindingRemove } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { bindingId, reason } = await request.json();

    if (!bindingId || !reason) {
      return NextResponse.json(
        { error: "请提供绑定ID和解绑原因" },
        { status: 400 }
      );
    }

    // 查找绑定
    const binding = await prisma.parentChild.findUnique({
      where: { id: bindingId },
      include: {
        parent: { include: { user: true } },
        child: { include: { student: true } },
      },
    });

    if (!binding) {
      return NextResponse.json(
        { error: "绑定不存在" },
        { status: 404 }
      );
    }

    // 更新绑定状态
    await prisma.parentChild.update({
      where: { id: bindingId },
      data: {
        status: "unbound",
        unboundAt: new Date(),
        unboundReason: reason,
        unboundById: admin.id,
      },
    });

    // 记录审计日志
    await logBindingRemove(
      admin.id,
      admin.email,
      "parent_child",
      bindingId,
      reason,
      {
        parentEmail: binding.parent.user?.email,
        parentName: binding.parent.name,
        childEmail: binding.child.email,
        childName: binding.child.student?.name || binding.child.name,
      },
      ip
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("解绑失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
