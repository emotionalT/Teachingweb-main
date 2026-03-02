import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/interactive-widgets/[id] - 获取单个互动元素
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const widget = await prisma.interactiveWidget.findUnique({
      where: { id },
      include: {
        block: {
          select: {
            id: true,
            title: true,
            sectionId: true,
          },
        },
      },
    });

    if (!widget) {
      return NextResponse.json(
        { ok: false, error: "互动元素不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      widget: {
        ...widget,
        config: JSON.parse(widget.config),
      },
    });
  } catch (error: any) {
    console.error("获取互动元素失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/interactive-widgets/[id] - 更新互动元素
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
        { ok: false, error: "只有任务教师可以更新互动元素" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { type, config, marker, title, description } = body;

    const widget = await prisma.interactiveWidget.update({
      where: { id },
      data: {
        ...(type !== undefined && { type }),
        ...(config !== undefined && { config: JSON.stringify(config) }),
        ...(marker !== undefined && { marker }),
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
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
    console.error("更新互动元素失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/interactive-widgets/[id] - 删除互动元素
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
        { ok: false, error: "只有任务教师可以删除互动元素" },
        { status: 403 }
      );
    }

    await prisma.interactiveWidget.delete({
      where: { id },
    });

    return NextResponse.json({
      ok: true,
      message: "互动元素已删除",
    });
  } catch (error: any) {
    console.error("删除互动元素失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
