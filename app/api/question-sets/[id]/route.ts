import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/question-sets/[id] - 获取题单详情
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const questionSet = await prisma.questionSet.findUnique({
      where: { id: id },
      include: {
        section: {
          select: {
            id: true,
            name: true,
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
        },
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        questions: {
          include: {
            question: {
              select: {
                id: true,
                type: true,
                usageMode: true,
                question: true,
                questionMedia: true,
                options: true,
                correctAnswer: true,
                explanation: true,
                difficulty: true,
                tags: true,
                estimatedTime: true,
              },
            },
          },
          orderBy: {
            order: "asc",
          },
        },
        _count: {
          select: {
            sessions: true,
          },
        },
      },
    });

    if (!questionSet) {
      return NextResponse.json(
        { ok: false, error: "题单不存在" },
        { status: 404 }
      );
    }

    // 解析 JSON 字段
    const setData = {
      ...questionSet,
      config: questionSet.config ? JSON.parse(questionSet.config) : null,
      questions: questionSet.questions.map((item) => ({
        ...item,
        question: {
          ...item.question,
          questionMedia: item.question.questionMedia
            ? JSON.parse(item.question.questionMedia)
            : null,
          options: item.question.options
            ? JSON.parse(item.question.options)
            : null,
          tags: item.question.tags ? JSON.parse(item.question.tags) : null,
        },
      })),
    };

    return NextResponse.json({
      ok: true,
      questionSet: setData,
    });
  } catch (error: any) {
    console.error("获取题单失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/question-sets/[id] - 更新题单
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
        { ok: false, error: "只有任务教师可以更新题单" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, description, type, config, status, questionIds } = body;

    const updateData: any = {};

    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (type !== undefined) updateData.type = type;
    if (status !== undefined) updateData.status = status;
    if (config !== undefined) {
      updateData.config = config ? JSON.stringify(config) : null;
    }

    // 更新题单基本信息
    const questionSet = await prisma.questionSet.update({
      where: { id: id },
      data: updateData,
    });

    // 如果提供了新的题目ID列表,更新题目关联
    if (questionIds && Array.isArray(questionIds)) {
      // 删除旧的关联
      await prisma.questionSetItem.deleteMany({
        where: { setId: id },
      });

      // 创建新的关联
      if (questionIds.length > 0) {
        await prisma.questionSetItem.createMany({
          data: questionIds.map((questionId: string, index: number) => ({
            setId: id,
            questionId,
            order: index,
          })),
        });
      }
    }

    // 获取完整的题单信息
    const completeSet = await prisma.questionSet.findUnique({
      where: { id: id },
      include: {
        section: {
          select: {
            id: true,
            name: true,
            module: {
              select: {
                name: true,
                course: {
                  select: {
                    name: true,
                    subject: true,
                  },
                },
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
        questions: {
          include: {
            question: {
              select: {
                id: true,
                type: true,
                question: true,
                difficulty: true,
                tags: true,
              },
            },
          },
          orderBy: {
            order: "asc",
          },
        },
      },
    });

    // 解析 JSON 字段
    const setData = {
      ...completeSet,
      config: completeSet?.config ? JSON.parse(completeSet.config) : null,
      questions: completeSet?.questions.map((item) => ({
        ...item,
        question: {
          ...item.question,
          tags: item.question.tags ? JSON.parse(item.question.tags) : null,
        },
      })),
    };

    return NextResponse.json({
      ok: true,
      questionSet: setData,
    });
  } catch (error: any) {
    console.error("更新题单失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/question-sets/[id] - 删除/归档题单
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
        { ok: false, error: "只有任务教师或管理员可以删除题单" },
        { status: 403 }
      );
    }

    // 检查是否有引用或练习会话
    const [hasReferences, hasSessions] = await Promise.all([
      prisma.taskReference.count({
        where: { questionSetId: id },
      }),
      prisma.practiceSession.count({
        where: { setId: id },
      }),
    ]);

    if (hasReferences > 0 || hasSessions > 0) {
      // 如果有引用或练习记录,只能归档
      const questionSet = await prisma.questionSet.update({
        where: { id: id },
        data: { status: "archived" },
      });

      return NextResponse.json({
        ok: true,
        message: "题单已归档(因为存在引用或练习记录)",
        questionSet,
      });
    }

    // 管理员可以硬删除
    if (user.admin) {
      await prisma.questionSet.delete({
        where: { id: id },
      });

      return NextResponse.json({
        ok: true,
        message: "题单已删除",
      });
    }

    // 否则归档
    const questionSet = await prisma.questionSet.update({
      where: { id: id },
      data: { status: "archived" },
    });

    return NextResponse.json({
      ok: true,
      message: "题单已归档",
      questionSet,
    });
  } catch (error: any) {
    console.error("删除题单失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
