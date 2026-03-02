import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logLoginSuccess, logLoginFailed } from "@/lib/audit";
import {
  getSecurityConfig,
  checkAccountLockout,
  recordLoginAttempt,
  clearLoginAttempts,
} from "@/lib/auth-help";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    // 获取客户端 IP
    const headersList = await headers();
    const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

    if (!email || !password) {
      await logLoginFailed(email || "未知", "邮箱或密码为空", ip);
      return NextResponse.json(
        { error: "请输入邮箱和密码" },
        { status: 400 }
      );
    }

    // 检查账号是否被锁定
    const lockoutStatus = await checkAccountLockout(email);
    if (lockoutStatus.locked) {
      const minutesRemaining = lockoutStatus.unlockTime
        ? Math.ceil((lockoutStatus.unlockTime.getTime() - Date.now()) / 60000)
        : 15;

      await logLoginFailed(email, "账号已锁定", ip);
      return NextResponse.json(
        {
          error: `登录尝试次数过多，账号已锁定。请在 ${minutesRemaining} 分钟后重试。`,
          locked: true,
          unlockTime: lockoutStatus.unlockTime,
        },
        { status: 429 }
      );
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        admin: true,
        roles: true,
      },
    });

    if (!user) {
      await recordLoginAttempt(email, false, ip, "用户不存在");
      await logLoginFailed(email, "用户不存在", ip);

      // 返回剩余尝试次数
      const newLockoutStatus = await checkAccountLockout(email);
      return NextResponse.json(
        {
          error: "邮箱或密码错误",
          remainingAttempts: newLockoutStatus.remainingAttempts,
        },
        { status: 401 }
      );
    }

    // 检查是否是管理员
    const isAdmin = user.admin || user.roles.some((r: typeof user.roles[number]) => r.role === "admin" && r.isActive);

    if (!isAdmin) {
      await recordLoginAttempt(email, false, ip, "非管理员");
      await logLoginFailed(email, "非管理员尝试访问管理后台", ip);
      return NextResponse.json(
        { error: "您没有管理员权限" },
        { status: 403 }
      );
    }

    // 检查用户状态
    if (user.status === "disabled") {
      await recordLoginAttempt(email, false, ip, "账号已禁用");
      await logLoginFailed(email, "账号已禁用", ip);
      return NextResponse.json(
        { error: "账号已被禁用，请联系其他管理员" },
        { status: 403 }
      );
    }

    if (user.status === "pending_activation") {
      await recordLoginAttempt(email, false, ip, "账号未激活");
      await logLoginFailed(email, "账号未激活", ip);
      return NextResponse.json(
        { error: "账号尚未激活，请先激活账号" },
        { status: 403 }
      );
    }

    // 验证密码
    if (!user.password) {
      await recordLoginAttempt(email, false, ip, "密码未设置");
      await logLoginFailed(email, "密码未设置", ip);
      return NextResponse.json(
        { error: "账号尚未设置密码" },
        { status: 403 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      await recordLoginAttempt(email, false, ip, "密码错误");
      await logLoginFailed(email, "密码错误", ip);

      // 返回剩余尝试次数
      const newLockoutStatus = await checkAccountLockout(email);
      return NextResponse.json(
        {
          error: "邮箱或密码错误",
          remainingAttempts: newLockoutStatus.remainingAttempts,
        },
        { status: 401 }
      );
    }

    // 密码验证成功，记录并清除失败记录
    await recordLoginAttempt(email, true, ip);
    await clearLoginAttempts(email);

    // 检查是否需要两步验证
    const securityConfig = await getSecurityConfig();

    if (securityConfig.enableTwoFactor) {
      // 检查用户是否有 TOTP
      const totpSecret = await prisma.totpSecret.findUnique({
        where: { userId: user.id },
      });

      const hasTOTP = totpSecret?.verified === true;

      // 如果用户启用了 TOTP，要求 TOTP 验证
      // 否则发送邮件验证码
      if (hasTOTP) {
        return NextResponse.json({
          requiresTwoFactor: true,
          twoFactorType: "totp",
          userId: user.id,
          message: "请输入您的身份验证器应用中的验证码",
        });
      } else {
        // 发送邮件验证码
        const { sendTwoFactorCodeEmail } = await import("@/lib/email");
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

        // 删除之前未使用的验证码
        await prisma.twoFactorCode.deleteMany({
          where: {
            userId: user.id,
            type: "email",
            usedAt: null,
          },
        });

        // 保存新验证码
        await prisma.twoFactorCode.create({
          data: {
            userId: user.id,
            code,
            type: "email",
            expiresAt,
          },
        });

        // 发送邮件
        await sendTwoFactorCodeEmail(
          user.email,
          user.admin?.name || user.name || "用户",
          code
        );

        return NextResponse.json({
          requiresTwoFactor: true,
          twoFactorType: "email",
          userId: user.id,
          message: "验证码已发送到您的邮箱",
        });
      }
    }

    // 不需要两步验证，直接登录
    const cookieStore = await cookies();
    const maxAge = securityConfig.sessionTimeout * 60; // 转换为秒

    cookieStore.set("userId", user.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: maxAge,
    });

    // 记录登录成功
    const roles = user.roles.filter((r: typeof user.roles[number]) => r.isActive).map((r: typeof user.roles[number]) => r.role);
    await logLoginSuccess(user.id, email, roles, ip);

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
    console.error("管理员登录错误:", error);
    return NextResponse.json(
      { error: "登录失败，请稍后重试" },
      { status: 500 }
    );
  }
}
