import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// POST /api/practice/feedback - 提交题目反馈
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { questionId, type, comment } = body;

    if (!questionId || !type) {
      return NextResponse.json(
        { ok: false, error: "questionId 和反馈类型为必填项" },
        { status: 400 }
      );
    }

    // 验证反馈类型
    const validTypes = ["unclear", "wrong_answer", "inappropriate"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        {
          ok: false,
          error: `无效的反馈类型。有效类型: ${validTypes.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // 检查是否已经提交过相同的反馈
    const existingFeedback = await prisma.questionFeedback.findFirst({
      where: {
        questionId,
        studentId: session.user.id!,
        type,
        resolved: false,
      },
    });

    if (existingFeedback) {
      return NextResponse.json(
        { ok: false, error: "您已经提交过此类型的反馈" },
        { status: 400 }
      );
    }

    // 创建反馈
    const feedback = await prisma.questionFeedback.create({
      data: {
        questionId,
        studentId: session.user.id!,
        type,
        comment: comment || null,
      },
      include: {
        question: {
          select: {
            id: true,
            type: true,
            question: true,
          },
        },
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      feedback,
      message: "感谢您的反馈,我们会尽快处理",
    });
  } catch (error: any) {
    console.error("提交反馈失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// GET /api/practice/feedback - 获取题目反馈列表(教师用)
export async function GET(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    // 检查是否是教师
    const user = await prisma.user.findUnique({
      where: { email: session.user.email! },
      include: { taskTeacher: true },
    });

    if (!user || !user.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有教师可以查看反馈列表" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const questionId = searchParams.get("questionId");
    const resolved = searchParams.get("resolved");
    const type = searchParams.get("type");

    const feedbacks = await prisma.questionFeedback.findMany({
      where: {
        ...(questionId && { questionId }),
        ...(resolved !== null && { resolved: resolved === "true" }),
        ...(type && { type }),
      },
      include: {
        question: {
          select: {
            id: true,
            type: true,
            question: true,
            section: {
              select: {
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
          },
        },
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
    });

    return NextResponse.json({
      ok: true,
      feedbacks,
    });
  } catch (error: any) {
    console.error("获取反馈列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
