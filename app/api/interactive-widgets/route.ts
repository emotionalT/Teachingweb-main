import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/interactive-widgets?blockId=xxx - 获取内容块的所有互动元素
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const blockId = searchParams.get("blockId");

    if (!blockId) {
      return NextResponse.json(
        { ok: false, error: "blockId is required" },
        { status: 400 }
      );
    }

    const widgets = await prisma.interactiveWidget.findMany({
      where: { blockId },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      ok: true,
      widgets,
    });
  } catch (error: any) {
    console.error("获取互动元素失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/interactive-widgets - 创建新的互动元素
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const user = session.user;

    if (!user || !user.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以创建互动元素" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { blockId, type, config, marker, title, description } = body;

    if (!blockId || !type || !config || !marker) {
      return NextResponse.json(
        { ok: false, error: "blockId, type, config, marker are required" },
        { status: 400 }
      );
    }

    // 检查 marker 是否已存在
    const existing = await prisma.interactiveWidget.findFirst({
      where: {
        blockId,
        marker,
      },
    });

    if (existing) {
      return NextResponse.json(
        { ok: false, error: `标记 ${marker} 已存在，请使用不同的标记` },
        { status: 400 }
      );
    }

    const widget = await prisma.interactiveWidget.create({
      data: {
        blockId,
        type,
        config: JSON.stringify(config),
        marker,
        title,
        description,
      },
    });

    return NextResponse.json({
      ok: true,
      widget: {
        ...widget,
        config: JSON.parse(widget.config),
      },
    });
  } catch (error: any) {
    console.error("创建互动元素失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
