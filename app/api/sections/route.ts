import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/sections - 获取小节列表
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const moduleId = searchParams.get("moduleId");
    const status = searchParams.get("status") || "active";

    if (!moduleId) {
      return NextResponse.json(
        { ok: false, error: "moduleId 参数必填" },
        { status: 400 }
      );
    }

    const sections = await prisma.section.findMany({
      where: {
        moduleId,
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
            contentBlocks: true,
            questions: true,
            questionSets: true,
          },
        },
      },
      orderBy: {
        order: "asc",
      },
    });

    return NextResponse.json({
      ok: true,
      sections,
    });
  } catch (error: any) {
    console.error("获取小节失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/sections - 创建新小节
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
        { ok: false, error: "只有任务教师可以创建小节" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      moduleId,
      name,
      description,
      learningGoals,
      estimatedMinutes,
      requiredExercises,
      optionalExtensions,
      order,
    } = body;

    if (!moduleId || !name || !learningGoals || !estimatedMinutes) {
      return NextResponse.json(
        { ok: false, error: "moduleId、名称、学习目标和预计用时为必填项" },
        { status: 400 }
      );
    }

    // 确保 learningGoals 是数组
    const goalsArray = Array.isArray(learningGoals)
      ? learningGoals
      : [learningGoals];

    const section = await prisma.section.create({
      data: {
        moduleId,
        name,
        description,
        learningGoals: JSON.stringify(goalsArray),
        estimatedMinutes,
        requiredExercises: requiredExercises
          ? JSON.stringify(requiredExercises)
          : null,
        optionalExtensions: optionalExtensions
          ? JSON.stringify(optionalExtensions)
          : null,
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
        module: {
          select: {
            id: true,
            name: true,
            course: {
              select: {
                id: true,
                name: true,
                subject: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      section,
    });
  } catch (error: any) {
    console.error("创建小节失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
