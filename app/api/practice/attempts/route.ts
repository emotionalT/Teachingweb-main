import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// POST /api/practice/attempts - 提交答题记录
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
    const { sessionId, questionId, studentAnswer, isSkipped, timeSpent } =
      body;
    const safeStudentAnswer =
      typeof studentAnswer === "string" ? studentAnswer : "";

    if (!sessionId || !questionId) {
      return NextResponse.json(
        { ok: false, error: "sessionId 和 questionId 为必填项" },
        { status: 400 }
      );
    }

    // 验证会话所有权
    const practiceSession = await prisma.practiceSession.findUnique({
      where: { id: sessionId },
    });

    if (!practiceSession) {
      return NextResponse.json(
        { ok: false, error: "练习会话不存在" },
        { status: 404 }
      );
    }

    if (practiceSession.studentId !== session.user.id) {
      return NextResponse.json(
        { ok: false, error: "无权提交此会话的答案" },
        { status: 403 }
      );
    }

    // 获取题目
    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      return NextResponse.json(
        { ok: false, error: "题目不存在" },
        { status: 404 }
      );
    }

    // 判断答案是否正确
    let isCorrect: boolean | null = null;
    if (!isSkipped && safeStudentAnswer) {
      // 简单的答案比较(实际使用中可能需要更复杂的逻辑)
      const safeCorrectAnswer =
        typeof question.correctAnswer === "string"
          ? question.correctAnswer
          : "";

      if (question.type === "choice") {
        // 选择题:比较选项
        isCorrect = safeStudentAnswer.trim() === safeCorrectAnswer.trim();
      } else if (question.type === "fill_blank") {
        // 填空题:去除空格后比较
        isCorrect =
          safeStudentAnswer.replace(/\s/g, "").toLowerCase() ===
          safeCorrectAnswer.replace(/\s/g, "").toLowerCase();
      } else {
        // 其他类型的题目可能需要教师批改,这里先设为null
        isCorrect = null;
      }
    }

    // 创建答题记录
    const attempt = await prisma.questionAttempt.create({
      data: {
        sessionId,
        questionId,
        studentId: session.user.id!,
        studentAnswer: safeStudentAnswer || null,
        isCorrect,
        isSkipped: isSkipped || false,
        timeSpent: timeSpent || null,
      },
      include: {
        question: {
          select: {
            id: true,
            type: true,
            correctAnswer: true,
            explanation: true,
          },
        },
      },
    });

    // 更新会话统计
    const updateData: any = {
      completed: {
        increment: 1,
      },
    };

    if (isSkipped) {
      updateData.skipped = {
        increment: 1,
      };
    } else if (isCorrect === true) {
      updateData.correct = {
        increment: 1,
      };
    }

    await prisma.practiceSession.update({
      where: { id: sessionId },
      data: updateData,
    });

    return NextResponse.json({
      ok: true,
      attempt: {
        ...attempt,
        // 立即返回正确答案和解析(用于快速测验的即时反馈)
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      },
    });
  } catch (error: any) {
    console.error("提交答题记录失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
