import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/question-sets - 获取题单列表
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const sectionId = searchParams.get("sectionId");
    const type = searchParams.get("type");
    const status = searchParams.get("status") || "active";

    const questionSets = await prisma.questionSet.findMany({
      where: {
        ...(sectionId && { sectionId }),
        ...(type && { type }),
        status,
      },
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
        _count: {
          select: {
            questions: true,
            sessions: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // 解析 JSON 字段
    const setsData = questionSets.map((set) => ({
      ...set,
      config: set.config ? JSON.parse(set.config) : null,
    }));

    return NextResponse.json({
      ok: true,
      questionSets: setsData,
    });
  } catch (error: any) {
    console.error("获取题单失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/question-sets - 创建新题单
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
        { ok: false, error: "只有任务教师可以创建题单" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      name,
      description,
      type,
      sectionId,
      config,
      questionIds,
      aiGenerated,
      aiPrompt,
    } = body;

    if (!name || !type) {
      return NextResponse.json(
        { ok: false, error: "题单名称和类型为必填项" },
        { status: 400 }
      );
    }

    // 验证类型
    const validTypes = ["flash_quiz", "practice", "exam"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { ok: false, error: `无效的题单类型。有效类型: ${validTypes.join(", ")}` },
        { status: 400 }
      );
    }

    // 创建题单
    const questionSet = await prisma.questionSet.create({
      data: {
        name,
        description,
        type,
        sectionId: sectionId || null,
        config: config ? JSON.stringify(config) : null,
        aiGenerated: aiGenerated || false,
        aiPrompt,
        createdById: user.taskTeacher.id,
      },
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
      },
    });

    // 如果提供了题目ID列表,添加题目到题单
    if (questionIds && Array.isArray(questionIds) && questionIds.length > 0) {
      await prisma.questionSetItem.createMany({
        data: questionIds.map((questionId: string, index: number) => ({
          setId: questionSet.id,
          questionId,
          order: index,
        })),
      });
    }

    // 获取完整的题单信息(包含题目)
    const completeSet = await prisma.questionSet.findUnique({
      where: { id: questionSet.id },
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
    console.error("创建题单失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
