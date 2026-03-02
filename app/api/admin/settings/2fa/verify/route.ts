import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSecurityConfig } from "@/lib/auth-help";
import { logLoginSuccess } from "@/lib/audit";

// 验证 TOTP 码（登录时使用）
export async function POST(request: Request) {
  try {
    const { userId, code, type } = await request.json();

    if (!userId || !code) {
      return NextResponse.json({ error: "参数不完整" }, { status: 400 });
    }

    // 获取用户信息
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        admin: true,
        roles: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }

    let isValid = false;

    if (type === "totp") {
      // 验证 TOTP
      const totpRecord = await prisma.totpSecret.findUnique({
        where: { userId },
      });

      if (!totpRecord || !totpRecord.verified) {
        return NextResponse.json({ error: "TOTP 未启用" }, { status: 400 });
      }

      isValid = authenticator.verify({
        token: code,
        secret: totpRecord.secret,
      });
    } else if (type === "email") {
      // 验证邮件验证码
      const emailCode = await prisma.twoFactorCode.findFirst({
        where: {
          userId,
          code,
          type: "email",
          expiresAt: { gt: new Date() },
          usedAt: null,
        },
      });

      if (emailCode) {
        isValid = true;
        // 标记验证码已使用
        await prisma.twoFactorCode.update({
          where: { id: emailCode.id },
          data: { usedAt: new Date() },
        });
      }
    } else {
      return NextResponse.json({ error: "无效的验证类型" }, { status: 400 });
    }

    if (!isValid) {
      return NextResponse.json({ error: "验证码错误" }, { status: 400 });
    }

    // 验证成功，设置 cookie 完成登录
    const cookieStore = await cookies();
    const securityConfig = await getSecurityConfig();
    const maxAge = securityConfig.sessionTimeout * 60;

    cookieStore.set("userId", user.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: maxAge,
    });

    // 记录登录成功
    const roles = user.roles.filter((r: typeof user.roles[number]) => r.isActive).map((r: typeof user.roles[number]) => r.role);
    await logLoginSuccess(user.id, user.email, roles, "unknown");

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.admin?.name || user.name,
        roles,
      },
    });
  } catch (error) {
    console.error("2FA 验证失败:", error);
    return NextResponse.json({ error: "验证失败" }, { status: 500 });
  }
}
