import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/modules - 获取模块列表
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get("courseId");
    const status = searchParams.get("status") || "active";

    if (!courseId) {
      return NextResponse.json(
        { ok: false, error: "courseId 参数必填" },
        { status: 400 }
      );
    }

    const modules = await prisma.module.findMany({
      where: {
        courseId,
        status,
      },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        updatedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            sections: true,
          },
        },
      },
      orderBy: {
        order: "asc",
      },
    });

    return NextResponse.json({
      ok: true,
      modules,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("获取模块失败:", error);
    return NextResponse.json(
      { ok: false, error: errorMessage },
      { status: 500 }
    );
  }
}

// POST /api/modules - 创建新模块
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
        { ok: false, error: "只有任务教师可以创建模块" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { courseId, name, description, order } = body;

    if (!courseId || !name) {
      return NextResponse.json(
        { ok: false, error: "courseId 和名称为必填项" },
        { status: 400 }
      );
    }

    const newModule = await prisma.module.create({
      data: {
        courseId,
        name,
        description,
        order: order || 0,
        createdById: user.taskTeacher.id,
      },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        course: {
          select: {
            id: true,
            name: true,
            subject: true,
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      module: newModule,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("创建模块失败:", error);
    return NextResponse.json(
      { ok: false, error: errorMessage },
      { status: 500 }
    );
  }
}
