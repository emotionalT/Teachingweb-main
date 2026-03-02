import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendTwoFactorCodeEmail } from "@/lib/email";

// 发送邮件验证码（登录时使用）
export async function POST(request: Request) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: "参数不完整" }, { status: 400 });
    }

    // 获取用户信息
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        admin: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }

    // 生成 6 位验证码
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // 设置 5 分钟过期
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 删除该用户之前未使用的验证码
    await prisma.twoFactorCode.deleteMany({
      where: {
        userId,
        type: "email",
        usedAt: null,
      },
    });

    // 保存验证码
    await prisma.twoFactorCode.create({
      data: {
        userId,
        code,
        type: "email",
        expiresAt,
      },
    });

    // 发送邮件
    const result = await sendTwoFactorCodeEmail(
      user.email,
      user.admin?.name || user.name || "用户",
      code
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "发送验证码失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.mock ? "验证码已发送（模拟模式）" : "验证码已发送",
      mock: result.mock,
    });
  } catch (error) {
    console.error("发送验证码失败:", error);
    return NextResponse.json({ error: "发送失败" }, { status: 500 });
  }
}
