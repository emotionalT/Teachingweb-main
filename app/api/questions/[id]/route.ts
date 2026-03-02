import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/questions/[id] - 获取单个题目详情
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const question = await prisma.question.findUnique({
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
        reviewedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            attempts: true,
            feedback: true,
            setQuestions: true,
          },
        },
        feedback: {
          where: {
            resolved: false,
          },
          include: {
            student: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 10,
        },
      },
    });

    if (!question) {
      return NextResponse.json(
        { ok: false, error: "题目不存在" },
        { status: 404 }
      );
    }

    // 解析 JSON 字段
    const questionData = {
      ...question,
      questionMedia: question.questionMedia
        ? JSON.parse(question.questionMedia)
        : null,
      options: question.options ? JSON.parse(question.options) : null,
      tags: question.tags ? JSON.parse(question.tags) : null,
    };

    return NextResponse.json({
      ok: true,
      question: questionData,
    });
  } catch (error: any) {
    console.error("获取题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/questions/[id] - 更新题目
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
        { ok: false, error: "只有任务教师可以更新题目" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      type,
      usageMode,
      question,
      questionMedia,
      options,
      correctAnswer,
      answerFormat,
      explanation,
      difficulty,
      tags,
      estimatedTime,
      reviewStatus,
      status,
    } = body;

    const updateData: any = {};

    if (type !== undefined) updateData.type = type;
    if (usageMode !== undefined) updateData.usageMode = usageMode;
    if (question !== undefined) updateData.question = question;
    if (correctAnswer !== undefined) updateData.correctAnswer = correctAnswer;
    if (answerFormat !== undefined) updateData.answerFormat = answerFormat;
    if (explanation !== undefined) updateData.explanation = explanation;
    if (difficulty !== undefined) updateData.difficulty = difficulty;
    if (estimatedTime !== undefined) updateData.estimatedTime = estimatedTime;
    if (status !== undefined) updateData.status = status;

    if (questionMedia !== undefined) {
      updateData.questionMedia = questionMedia
        ? JSON.stringify(questionMedia)
        : null;
    }

    if (options !== undefined) {
      // 处理选择题options格式 - 确保统一为对象数组格式
      let formattedOptions = options;
      if (type === "choice" && options && Array.isArray(options)) {
        // 检查是否为旧格式字符串数组
        if (typeof options[0] === 'string') {
          console.warn("⚠️ 检测到旧格式选项（字符串数组），正在转换为新格式...");
          const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
          formattedOptions = options.map((opt: string, index: number) => {
            const match = opt.match(/^([A-Z])[.\s]*(.*)/);
            const label = match ? match[1] : labels[index];
            const text = match ? match[2].trim() : opt;

            // 从correctAnswer判断是否正确
            const isCorrect = correctAnswer && (
              label.trim().toUpperCase() === correctAnswer.trim().toUpperCase() ||
              text.trim() === correctAnswer.trim()
            );

            return {
              label,
              text,
              isCorrect: isCorrect || false
            };
          });
          console.log("✅ 已转换选项格式:", JSON.stringify(formattedOptions));
        }
      }
      updateData.options = formattedOptions ? JSON.stringify(formattedOptions) : null;
    }

    if (tags !== undefined) {
      updateData.tags = tags ? JSON.stringify(tags) : null;
    }

    // 如果审核状态变化,记录审核者
    if (reviewStatus !== undefined && reviewStatus !== "draft") {
      updateData.reviewStatus = reviewStatus;
      updateData.reviewedById = user.taskTeacher.id;
    }

    const questionData = await prisma.question.update({
      where: { id: id },
      data: updateData,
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
        reviewedBy: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    // 解析 JSON 字段
    const questionResult = {
      ...questionData,
      questionMedia: questionData.questionMedia
        ? JSON.parse(questionData.questionMedia)
        : null,
      options: questionData.options ? JSON.parse(questionData.options) : null,
      tags: questionData.tags ? JSON.parse(questionData.tags) : null,
    };

    return NextResponse.json({
      ok: true,
      question: questionResult,
    });
  } catch (error: any) {
    console.error("更新题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/questions/[id] - 删除/归档题目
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
        { ok: false, error: "只有任务教师或管理员可以删除题目" },
        { status: 403 }
      );
    }

    // 检查是否被题单引用
    const isReferenced = await prisma.questionSetItem.count({
      where: {
        questionId: id,
      },
    });

    // 查找所有引用该题目的 InteractiveWidget
    // 因为 questionId 存储在 config JSON 中，需要查找所有 question 类型的 widget
    const questionWidgets = await prisma.interactiveWidget.findMany({
      where: {
        type: "question",
      },
    });

    // 过滤出实际引用该题目的 widgets
    const widgetsToDelete = questionWidgets.filter((widget) => {
      try {
        const config = JSON.parse(widget.config);
        return config.questionId === id;
      } catch {
        return false;
      }
    });

    if (isReferenced > 0) {
      // 如果被引用,只能归档
      const question = await prisma.question.update({
        where: { id: id },
        data: {
          status: "archived",
        },
      });

      // 归档时也删除关联的 widgets
      if (widgetsToDelete.length > 0) {
        await prisma.interactiveWidget.deleteMany({
          where: {
            id: {
              in: widgetsToDelete.map((w) => w.id),
            },
          },
        });
      }

      return NextResponse.json({
        ok: true,
        message: "题目已归档(因为被题单引用)",
        question,
      });
    }

    // 管理员可以硬删除
    if (user.admin) {
      // 先删除关联的 widgets
      if (widgetsToDelete.length > 0) {
        await prisma.interactiveWidget.deleteMany({
          where: {
            id: {
              in: widgetsToDelete.map((w) => w.id),
            },
          },
        });
      }

      await prisma.question.delete({
        where: { id: id },
      });

      return NextResponse.json({
        ok: true,
        message: "题目已删除",
      });
    }

    // 否则归档
    // 归档时也删除关联的 widgets
    if (widgetsToDelete.length > 0) {
      await prisma.interactiveWidget.deleteMany({
        where: {
          id: {
            in: widgetsToDelete.map((w) => w.id),
          },
        },
      });
    }

    const question = await prisma.question.update({
      where: { id: id },
      data: {
        status: "archived",
      },
    });

    return NextResponse.json({
      ok: true,
      message: "题目已归档",
      question,
    });
  } catch (error: any) {
    console.error("删除题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
