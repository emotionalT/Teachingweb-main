import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET - 获取复习题库列表
export async function GET(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "仅限学生访问" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const sourceType = searchParams.get("sourceType"); // ai_flashcard | teacher_question
    const questionType = searchParams.get("questionType");
    const subject = searchParams.get("subject");
    const onlyWrong = searchParams.get("onlyWrong") === "true";

    const where: any = {
      studentId: me.id,
    };

    if (sourceType) {
      where.sourceType = sourceType;
    }

    if (questionType) {
      where.questionType = questionType;
    }

    if (subject) {
      where.subject = subject;
    }

    if (onlyWrong) {
      where.wasCorrect = false;
    }

    const questions = await prisma.savedQuestion.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        sourceType: true,
        questionType: true,
        content: true,
        answer: true,
        options: true,
        subject: true,
        topic: true,
        difficulty: true,
        wasCorrect: true,
        note: true,
        practiceCount: true,
        correctCount: true,
        lastPracticedAt: true,
        createdAt: true,
      },
    });

    // 统计信息
    const stats = await prisma.savedQuestion.groupBy({
      by: ["sourceType"],
      where: { studentId: me.id },
      _count: true,
    });

    const wrongCount = await prisma.savedQuestion.count({
      where: { studentId: me.id, wasCorrect: false },
    });

    // 获取所有科目（用于筛选）
    const subjects = await prisma.savedQuestion.findMany({
      where: { studentId: me.id, subject: { not: null } },
      select: { subject: true },
      distinct: ["subject"],
    });

    return NextResponse.json({
      ok: true,
      questions,
      stats: {
        total: questions.length,
        bySource: stats.reduce((acc, s) => {
          acc[s.sourceType] = s._count;
          return acc;
        }, {} as Record<string, number>),
        wrongCount,
      },
      subjects: subjects.map((s) => s.subject).filter(Boolean),
    });
  } catch (error: any) {
    console.error("获取复习题库失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST - 添加题目到复习题库
export async function POST(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "仅限学生使用" }, { status: 403 });
    }

    const body = await req.json();
    const {
      sourceType,
      questionType,
      content,
      answer,
      options,
      originalQuestionId,
      subject,
      topic,
      difficulty,
      wasCorrect,
      note,
    } = body;

    // 验证必填字段
    if (!sourceType || !questionType || !content || !answer) {
      return NextResponse.json(
        { ok: false, error: "缺少必填字段" },
        { status: 400 }
      );
    }

    // 检查是否已收藏（防止重复）
    if (originalQuestionId) {
      const existing = await prisma.savedQuestion.findFirst({
        where: {
          studentId: me.id,
          originalQuestionId,
        },
      });

      if (existing) {
        return NextResponse.json(
          { ok: false, error: "该题目已在复习题库中" },
          { status: 400 }
        );
      }
    }

    // 对于 AI 闪卡，检查内容是否重复
    if (sourceType === "ai_flashcard") {
      const existing = await prisma.savedQuestion.findFirst({
        where: {
          studentId: me.id,
          sourceType: "ai_flashcard",
          content,
        },
      });

      if (existing) {
        return NextResponse.json(
          { ok: false, error: "该题目已在复习题库中" },
          { status: 400 }
        );
      }
    }

    const savedQuestion = await prisma.savedQuestion.create({
      data: {
        studentId: me.id,
        sourceType,
        questionType,
        content,
        answer,
        options: options || null,
        originalQuestionId: originalQuestionId || null,
        subject: subject || null,
        topic: topic || null,
        difficulty: difficulty || null,
        wasCorrect: wasCorrect ?? null,
        note: note || null,
      },
    });

    return NextResponse.json({
      ok: true,
      savedQuestion: {
        id: savedQuestion.id,
        content: savedQuestion.content,
        createdAt: savedQuestion.createdAt,
      },
    });
  } catch (error: any) {
    console.error("添加到复习题库失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
