import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

// 生成班级码
function generateClassCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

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
        { error: "请提供班级ID和操作类型" },
        { status: 400 }
      );
    }

    // 查找班级
    const classInfo = await prisma.class.findUnique({
      where: { id },
    });

    if (!classInfo) {
      return NextResponse.json(
        { error: "班级不存在" },
        { status: 404 }
      );
    }

    if (action === "pause") {
      if (!reason) {
        return NextResponse.json(
          { error: "请提供暂停原因" },
          { status: 400 }
        );
      }

      if (classInfo.codeStatus !== "active") {
        return NextResponse.json(
          { error: "班级码不是有效状态" },
          { status: 400 }
        );
      }

      // 暂停班级码
      await prisma.class.update({
        where: { id },
        data: {
          codeStatus: "paused",
          codePausedAt: new Date(),
          codePausedReason: reason,
        },
      });

      // 记录审计日志
      await createAuditLog({
        actorId: admin.id,
        actorEmail: admin.email,
        actorIp: ip,
        category: "invitation",
        action: "update",
        targetType: "Class",
        targetId: id,
        description: `暂停班级 ${classInfo.name} 的邀请码`,
        reason,
        severity: "warning",
      });

      return NextResponse.json({ success: true });
    }

    if (action === "resume") {
      if (classInfo.codeStatus !== "paused") {
        return NextResponse.json(
          { error: "班级码不是暂停状态" },
          { status: 400 }
        );
      }

      // 恢复班级码
      await prisma.class.update({
        where: { id },
        data: {
          codeStatus: "active",
          codePausedAt: null,
          codePausedReason: null,
        },
      });

      // 记录审计日志
      await createAuditLog({
        actorId: admin.id,
        actorEmail: admin.email,
        actorIp: ip,
        category: "invitation",
        action: "update",
        targetType: "Class",
        targetId: id,
        description: `恢复班级 ${classInfo.name} 的邀请码`,
      });

      return NextResponse.json({ success: true });
    }

    if (action === "regenerate") {
      // 生成新的班级码
      let newCode = generateClassCode();
      let attempts = 0;

      // 确保唯一性
      while (attempts < 10) {
        const existing = await prisma.class.findUnique({
          where: { code: newCode },
        });
        if (!existing) break;
        newCode = generateClassCode();
        attempts++;
      }

      if (attempts >= 10) {
        return NextResponse.json(
          { error: "无法生成唯一班级码，请稍后重试" },
          { status: 500 }
        );
      }

      // 保存旧码到历史
      const oldCode = classInfo.code;
      let codeHistory: string[] = [];
      try {
        codeHistory = classInfo.codeHistory ? JSON.parse(classInfo.codeHistory) : [];
      } catch {
        codeHistory = [];
      }
      codeHistory.push(JSON.stringify({
        code: oldCode,
        revokedAt: new Date().toISOString(),
        revokedById: admin.id,
        reason: reason || "重新生成",
      }));

      // 更新班级码
      await prisma.class.update({
        where: { id },
        data: {
          code: newCode,
          codeStatus: "active",
          codePausedAt: null,
          codePausedReason: null,
          codeRevokedAt: new Date(),
          codeRevokedById: admin.id,
          codeHistory: JSON.stringify(codeHistory),
        },
      });

      // 记录审计日志
      await createAuditLog({
        actorId: admin.id,
        actorEmail: admin.email,
        actorIp: ip,
        category: "invitation",
        action: "update",
        targetType: "Class",
        targetId: id,
        description: `重新生成班级 ${classInfo.name} 的邀请码: ${oldCode} -> ${newCode}`,
        details: { oldCode, newCode },
        reason,
        severity: "warning",
      });

      return NextResponse.json({ success: true, newCode });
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
