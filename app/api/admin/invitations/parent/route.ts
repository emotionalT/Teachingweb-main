import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { logInvitationRevoke } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { id, action, reason } = await request.json();

    if (!id || !action) {
      return NextResponse.json(
        { error: "请提供邀请码ID和操作类型" },
        { status: 400 }
      );
    }

    // 查找邀请码
    const invitation = await prisma.parentInvitation.findUnique({
      where: { id },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "邀请码不存在" },
        { status: 404 }
      );
    }

    if (action === "revoke") {
      if (!reason) {
        return NextResponse.json(
          { error: "请提供撤销原因" },
          { status: 400 }
        );
      }

      if (invitation.status !== "active") {
        return NextResponse.json(
          { error: "邀请码已不是有效状态" },
          { status: 400 }
        );
      }

      // 撤销邀请码
      await prisma.parentInvitation.update({
        where: { id },
        data: {
          status: "revoked",
          revokedAt: new Date(),
          revokedById: admin.id,
          revokedReason: reason,
        },
      });

      // 记录审计日志
      await logInvitationRevoke(
        admin.id,
        admin.email,
        "parent",
        id,
        invitation.code,
        reason,
        ip
      );

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { error: "不支持的操作" },
      { status: 400 }
    );
  } catch (error) {
    console.error("操作失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
