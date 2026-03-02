import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/sections/[id] - 获取单个小节详情
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const section = await prisma.section.findUnique({
      where: { id: id },
      include: {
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
        contentBlocks: {
          where: {
            status: "active",
          },
          orderBy: {
            order: "asc",
          },
          select: {
            id: true,
            type: true,
            title: true,
            order: true,
            difficulty: true,
            estimatedMinutes: true,
          },
        },
        questions: {
          where: {
            status: "active",
          },
          select: {
            id: true,
            type: true,
            usageMode: true,
            difficulty: true,
          },
        },
        questionSets: {
          where: {
            status: "active",
          },
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
      },
    });

    if (!section) {
      return NextResponse.json(
        { ok: false, error: "小节不存在" },
        { status: 404 }
      );
    }

    // 解析 JSON 字段
    const sectionData = {
      ...section,
      learningGoals: JSON.parse(section.learningGoals),
      requiredExercises: section.requiredExercises
        ? JSON.parse(section.requiredExercises)
        : null,
      optionalExtensions: section.optionalExtensions
        ? JSON.parse(section.optionalExtensions)
        : null,
    };

    return NextResponse.json({
      ok: true,
      section: sectionData,
    });
  } catch (error: any) {
    console.error("获取小节失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/sections/[id] - 更新小节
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
        { ok: false, error: "只有任务教师可以更新小节" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      name,
      description,
      learningGoals,
      estimatedMinutes,
      requiredExercises,
      optionalExtensions,
      order,
      status,
    } = body;

    const updateData: any = {
      updatedById: user.taskTeacher.id,
    };

    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (estimatedMinutes !== undefined)
      updateData.estimatedMinutes = estimatedMinutes;
    if (order !== undefined) updateData.order = order;
    if (status !== undefined) updateData.status = status;

    if (learningGoals !== undefined) {
      const goalsArray = Array.isArray(learningGoals)
        ? learningGoals
        : [learningGoals];
      updateData.learningGoals = JSON.stringify(goalsArray);
    }

    if (requiredExercises !== undefined) {
      updateData.requiredExercises = requiredExercises
        ? JSON.stringify(requiredExercises)
        : null;
    }

    if (optionalExtensions !== undefined) {
      updateData.optionalExtensions = optionalExtensions
        ? JSON.stringify(optionalExtensions)
        : null;
    }

    const section = await prisma.section.update({
      where: { id: id },
      data: updateData,
      include: {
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
      },
    });

    // 解析 JSON 字段
    const sectionData = {
      ...section,
      learningGoals: JSON.parse(section.learningGoals),
      requiredExercises: section.requiredExercises
        ? JSON.parse(section.requiredExercises)
        : null,
      optionalExtensions: section.optionalExtensions
        ? JSON.parse(section.optionalExtensions)
        : null,
    };

    return NextResponse.json({
      ok: true,
      section: sectionData,
    });
  } catch (error: any) {
    console.error("更新小节失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/sections/[id] - 删除/归档小节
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

    if (!user || (!user.taskTeacher && !user.admin)) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师或管理员可以删除小节" },
        { status: 403 }
      );
    }

    // 统计影响范围
    const contentBlockCount = await prisma.contentBlock.count({
      where: { sectionId: id, status: "active" },
    });

    const questionCount = await prisma.question.count({
      where: { sectionId: id, status: "active" },
    });

    const questionSetCount = await prisma.questionSet.count({
      where: { sectionId: id, status: "active" },
    });

    // 检查是否有引用
    const hasReferences = await prisma.taskReference.count({
      where: {
        OR: [
          { sectionId: id },
          {
            contentBlock: {
              sectionId: id,
            },
          },
        ],
      },
    });

    if (hasReferences > 0) {
      // 如果有引用,只能归档
      const section = await prisma.section.update({
        where: { id: id },
        data: {
          status: "archived",
          updatedById: user.taskTeacher?.id,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `小节已归档(因为被 ${hasReferences} 个任务引用)`,
        affectedContentBlocks: contentBlockCount,
        affectedQuestions: questionCount,
        affectedQuestionSets: questionSetCount,
        taskReferences: hasReferences,
        section,
      });
    }

    // 管理员可以硬删除
    if (user.admin) {
      await prisma.section.delete({
        where: { id: id },
      });

      return NextResponse.json({
        ok: true,
        message: "小节已删除",
        affectedContentBlocks: contentBlockCount,
        affectedQuestions: questionCount,
        affectedQuestionSets: questionSetCount,
      });
    }

    // 否则归档
    const section = await prisma.section.update({
      where: { id: id },
      data: {
        status: "archived",
        updatedById: user.taskTeacher?.id,
      },
    });

    return NextResponse.json({
      ok: true,
      message: "小节已归档",
      affectedContentBlocks: contentBlockCount,
      affectedQuestions: questionCount,
      affectedQuestionSets: questionSetCount,
      section,
    });
  } catch (error: any) {
    console.error("删除小节失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
