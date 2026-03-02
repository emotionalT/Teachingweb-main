import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { sendEmail, getEmailConfig } from "@/lib/email";

export async function POST(request: NextRequest) {
  try {
    const me = await getCurrentUser();

    // 验证管理员权限
    if (!me || !me.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "请输入有效的邮箱地址" }, { status: 400 });
    }

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: "邮箱格式无效" }, { status: 400 });
    }

    // 获取邮件配置
    const config = await getEmailConfig();

    // 发送测试邮件
    const result = await sendEmail({
      to: email,
      subject: "测试邮件 - 教学管理系统",
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #2D3250;">测试邮件</h2>
          <p>这是一封来自教学管理系统的测试邮件。</p>
          <p>如果您收到了这封邮件，说明邮件服务配置正确。</p>
          <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 20px 0;" />
          <p style="color: #9CA3AF; font-size: 12px;">
            此邮件由管理员 ${me.email} 于 ${new Date().toLocaleString("zh-CN")} 发送
          </p>
          <p style="color: #9CA3AF; font-size: 12px;">
            当前邮件服务商: ${config.provider === 'mock' ? '模拟模式' : config.provider === 'resend' ? 'Resend' : 'SMTP'}
          </p>
        </div>
      `,
    });

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        actorId: me.id,
        actorEmail: me.email || "",
        category: "system",
        action: "update",
        description: `发送测试邮件${result.mock ? '（模拟模式）' : ''}到 ${email}`,
        severity: "info",
        success: result.success,
        errorMessage: result.error,
      },
    });

    if (!result.success) {
      return NextResponse.json({
        error: result.error || "邮件发送失败",
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: result.mock
        ? "测试邮件已发送（模拟模式，未实际发送）"
        : "测试邮件已发送",
      mode: config.provider,
      messageId: result.messageId,
    });
  } catch (error) {
    console.error("发送测试邮件失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
