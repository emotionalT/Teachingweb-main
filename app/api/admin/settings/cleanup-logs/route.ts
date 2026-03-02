import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getSecurityConfig } from "@/lib/auth-help";

// 清理过期的审计日志
export async function POST() {
  try {
    const user = await getCurrentUser();

    // 验证管理员权限
    if (!user || !user.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    // 获取日志保留天数配置
    const config = await getSecurityConfig();
    const retentionDays = config.auditLogRetention;

    // 计算截止日期
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    // 删除过期日志
    const result = await prisma.auditLog.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
      },
    });

    // 同时清理过期的登录尝试记录（保留30天）
    const loginAttemptCutoff = new Date();
    loginAttemptCutoff.setDate(loginAttemptCutoff.getDate() - 30);

    const loginAttemptResult = await prisma.loginAttempt.deleteMany({
      where: {
        createdAt: {
          lt: loginAttemptCutoff,
        },
      },
    });

    // 清理过期的两步验证码（已过期或已使用超过1天的）
    const twoFactorCutoff = new Date();
    twoFactorCutoff.setDate(twoFactorCutoff.getDate() - 1);

    const twoFactorResult = await prisma.twoFactorCode.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { usedAt: { lt: twoFactorCutoff } },
        ],
      },
    });

    // 记录清理操作到审计日志
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        category: "system",
        action: "delete",
        description: `清理过期数据：删除了 ${result.count} 条审计日志（超过 ${retentionDays} 天）、${loginAttemptResult.count} 条登录尝试记录、${twoFactorResult.count} 条两步验证码`,
        severity: "info",
        success: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "清理完成",
      deleted: {
        auditLogs: result.count,
        loginAttempts: loginAttemptResult.count,
        twoFactorCodes: twoFactorResult.count,
      },
      retentionDays,
    });
  } catch (error) {
    console.error("清理日志失败:", error);
    return NextResponse.json({ error: "清理失败" }, { status: 500 });
  }
}

// 获取日志统计信息
export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user || !user.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    const config = await getSecurityConfig();
    const retentionDays = config.auditLogRetention;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    // 统计将要删除的日志数量
    const [totalLogs, expiredLogs, oldestLog] = await Promise.all([
      prisma.auditLog.count(),
      prisma.auditLog.count({
        where: {
          createdAt: { lt: cutoffDate },
        },
      }),
      prisma.auditLog.findFirst({
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
    ]);

    return NextResponse.json({
      totalLogs,
      expiredLogs,
      retentionDays,
      oldestLogDate: oldestLog?.createdAt || null,
    });
  } catch (error) {
    console.error("获取日志统计失败:", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}
