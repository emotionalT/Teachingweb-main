import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { bindingId } = await request.json();

    if (!bindingId) {
      return NextResponse.json(
        { error: "请提供绑定ID" },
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

    if (binding.status !== "frozen") {
      return NextResponse.json(
        { error: "绑定未被冻结" },
        { status: 400 }
      );
    }

    // 更新绑定状态
    await prisma.parentChild.update({
      where: { id: bindingId },
      data: {
        status: "active",
        frozenAt: null,
        frozenReason: null,
      },
    });

    // 记录审计日志
    await createAuditLog({
      actorId: admin.id,
      actorEmail: admin.email,
      actorIp: ip,
      category: "binding",
      action: "unfreeze",
      targetType: "ParentChild",
      targetId: bindingId,
      description: `解冻 ${binding.parent.name} 和 ${binding.child.student?.name || binding.child.email} 的绑定`,
      details: {
        parentEmail: binding.parent.user?.email,
        childEmail: binding.child.email,
        previousFrozenReason: binding.frozenReason,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("解冻失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
