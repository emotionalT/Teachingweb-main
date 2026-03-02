import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { sendActivationEmail } from "@/lib/email";
import { getCurrentAdmin } from "@/lib/auth";
import crypto from "crypto";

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
    });

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    if (user.status !== "pending_activation") {
      return NextResponse.json(
        { error: "用户不处于待激活状态" },
        { status: 400 }
      );
    }

    // 生成新的激活令牌
    const activationToken = crypto.randomBytes(32).toString("hex");
    const activationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24小时

    // 更新用户
    await prisma.user.update({
      where: { id: userId },
      data: {
        activationToken,
        activationTokenExpiresAt,
      },
    });

    // 发送激活邮件
    const emailResult = await sendActivationEmail(
      user.email,
      user.name || user.email.split("@")[0],
      activationToken
    );

    // 记录审计日志
    await createAuditLog({
      actorId: admin.id,
      actorEmail: admin.email,
      actorIp: ip,
      category: "user",
      action: "update",
      targetType: "User",
      targetId: userId,
      targetEmail: user.email,
      description: `重新发送激活邮件给 ${user.email}`,
      details: { emailSent: emailResult.success },
    });

    if (!emailResult.success) {
      return NextResponse.json(
        { error: `邮件发送失败: ${emailResult.error}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("重发激活邮件失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
