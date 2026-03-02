import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/practice/sessions/[id] - 获取练习会话详情
export async function GET(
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

    const practiceSession = await prisma.practiceSession.findUnique({
      where: { id: id },
      include: {
        set: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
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
        attempts: {
          include: {
            question: {
              select: {
                id: true,
                type: true,
                question: true,
                questionMedia: true,
                options: true,
                correctAnswer: true,
                explanation: true,
                difficulty: true,
              },
            },
          },
          orderBy: {
            attemptedAt: "asc",
          },
        },
      },
    });

    if (!practiceSession) {
      return NextResponse.json(
        { ok: false, error: "练习会话不存在" },
        { status: 404 }
      );
    }

    // 只允许查看自己的练习会话
    if (practiceSession.studentId !== session.user.id) {
      return NextResponse.json(
        { ok: false, error: "无权查看此练习会话" },
        { status: 403 }
      );
    }

    // 解析 JSON 字段
    const sessionData = {
      ...practiceSession,
      configSnapshot: practiceSession.configSnapshot
        ? JSON.parse(practiceSession.configSnapshot)
        : null,
      attempts: practiceSession.attempts.map((attempt) => ({
        ...attempt,
        question: {
          ...attempt.question,
          questionMedia: attempt.question.questionMedia
            ? JSON.parse(attempt.question.questionMedia)
            : null,
          options: attempt.question.options
            ? JSON.parse(attempt.question.options)
            : null,
        },
      })),
    };

    return NextResponse.json({
      ok: true,
      session: sessionData,
    });
  } catch (error: any) {
    console.error("获取练习会话失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/practice/sessions/[id] - 更新练习会话状态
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

    // 验证会话所有权
    const practiceSession = await prisma.practiceSession.findUnique({
      where: { id: id },
    });

    if (!practiceSession) {
      return NextResponse.json(
        { ok: false, error: "练习会话不存在" },
        { status: 404 }
      );
    }

    if (practiceSession.studentId !== session.user.id) {
      return NextResponse.json(
        { ok: false, error: "无权修改此练习会话" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { status } = body;

    const updateData: any = {};

    if (status !== undefined) {
      updateData.status = status;
      if (status === "completed" || status === "abandoned") {
        updateData.completedAt = new Date();
      }
    }

    const updated = await prisma.practiceSession.update({
      where: { id: id },
      data: updateData,
    });

    return NextResponse.json({
      ok: true,
      session: {
        ...updated,
        configSnapshot: updated.configSnapshot
          ? JSON.parse(updated.configSnapshot)
          : null,
      },
    });
  } catch (error: any) {
    console.error("更新练习会话失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
