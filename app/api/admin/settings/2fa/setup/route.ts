import { NextResponse } from "next/server";
import { authenticator } from "otplib";
import * as QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// 生成 TOTP 密钥和 QR 码
export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user || !user.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    // 检查是否已有已验证的 TOTP
    const existingTotp = await prisma.totpSecret.findUnique({
      where: { userId: user.id },
    });

    if (existingTotp?.verified) {
      return NextResponse.json({
        enabled: true,
        message: "两步验证已启用",
      });
    }

    // 生成新的密钥
    const secret = authenticator.generateSecret();

    // 保存或更新密钥（未验证状态）
    await prisma.totpSecret.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        secret,
        verified: false,
      },
      update: {
        secret,
        verified: false,
        verifiedAt: null,
      },
    });

    // 生成 otpauth URL
    const otpauthUrl = authenticator.keyuri(
      user.email,
      "教学管理系统",
      secret
    );

    // 生成 QR 码
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    return NextResponse.json({
      enabled: false,
      secret,
      qrCode: qrCodeDataUrl,
      otpauthUrl,
    });
  } catch (error) {
    console.error("获取 2FA 设置失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}

// 验证 TOTP 码并启用 2FA
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user || !user.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    const { code } = await request.json();

    if (!code || typeof code !== "string") {
      return NextResponse.json({ error: "请输入验证码" }, { status: 400 });
    }

    // 获取用户的 TOTP 密钥
    const totpRecord = await prisma.totpSecret.findUnique({
      where: { userId: user.id },
    });

    if (!totpRecord) {
      return NextResponse.json({ error: "请先获取二维码" }, { status: 400 });
    }

    // 验证 TOTP 码
    const isValid = authenticator.verify({
      token: code,
      secret: totpRecord.secret,
    });

    if (!isValid) {
      return NextResponse.json({ error: "验证码错误" }, { status: 400 });
    }

    // 标记为已验证
    await prisma.totpSecret.update({
      where: { userId: user.id },
      data: {
        verified: true,
        verifiedAt: new Date(),
      },
    });

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        category: "auth",
        action: "update",
        description: "启用了 TOTP 两步验证",
        severity: "info",
        success: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "两步验证已启用",
    });
  } catch (error) {
    console.error("启用 2FA 失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}

// 禁用 2FA
export async function DELETE() {
  try {
    const user = await getCurrentUser();

    if (!user || !user.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    // 删除 TOTP 记录
    await prisma.totpSecret.deleteMany({
      where: { userId: user.id },
    });

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        category: "auth",
        action: "update",
        description: "禁用了 TOTP 两步验证",
        severity: "warning",
        success: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "两步验证已禁用",
    });
  } catch (error) {
    console.error("禁用 2FA 失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
