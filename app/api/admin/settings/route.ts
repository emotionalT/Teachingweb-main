import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET - 获取所有系统设置
export async function GET() {
  try {
    const me = await getCurrentUser();

    // 验证管理员权限
    if (!me || !me.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    const configs = await prisma.systemConfig.findMany({
      orderBy: { category: "asc" },
    });

    // 将配置转换为前端需要的格式
    const settings: Record<string, Record<string, string>> = {};
    for (const config of configs) {
      if (!settings[config.category]) {
        settings[config.category] = {};
      }
      settings[config.category][config.key] = config.value;
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("获取系统设置失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}

// POST - 保存系统设置
export async function POST(request: NextRequest) {
  try {
    const me = await getCurrentUser();

    // 验证管理员权限
    if (!me || !me.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    const { settings } = await request.json();

    if (!settings || typeof settings !== "object") {
      return NextResponse.json({ error: "参数无效" }, { status: 400 });
    }

    // 批量更新设置
    const updates: Promise<unknown>[] = [];

    for (const [category, items] of Object.entries(settings)) {
      if (typeof items !== "object" || items === null) continue;

      for (const [key, value] of Object.entries(items as Record<string, unknown>)) {
        const configKey = `${category}.${key}`;

        updates.push(
          prisma.systemConfig.upsert({
            where: { key: configKey },
            update: {
              value: String(value),
              category,
              updatedById: me.id,
            },
            create: {
              key: configKey,
              value: String(value),
              category,
              updatedById: me.id,
            },
          })
        );
      }
    }

    await Promise.all(updates);

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        actorId: me.id,
        actorEmail: me.email || "",
        category: "system",
        action: "update",
        description: "更新系统设置",
        details: JSON.stringify(settings),
        severity: "info",
        success: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("保存系统设置失败:", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
