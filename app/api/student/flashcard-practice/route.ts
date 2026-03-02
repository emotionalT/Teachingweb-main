import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST /api/student/flashcard-practice - 保存闪卡练习结果
export async function POST(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    // 检查是否是学生角色
    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { grade, subject, topic, difficulty, totalQuestions, correctCount, results } = body;

    // 验证必填字段
    if (!grade || !subject || !topic || !difficulty || totalQuestions === undefined || correctCount === undefined) {
      return NextResponse.json({ ok: false, error: "缺少必填字段" }, { status: 400 });
    }

    // 创建闪卡练习记录
    const session = await prisma.flashcardSession.create({
      data: {
        studentId: me.id,
        grade,
        subject,
        topic,
        difficulty,
        totalQuestions,
        correctCount,
        results: JSON.stringify(results || []),
      },
    });

    return NextResponse.json({
      ok: true,
      session: {
        id: session.id,
        completedAt: session.completedAt,
      },
    });
  } catch (error) {
    console.error("保存闪卡练习失败:", error);
    return NextResponse.json({ ok: false, error: "保存失败" }, { status: 500 });
  }
}

// GET /api/student/flashcard-practice - 获取学生的闪卡练习历史
export async function GET() {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    // 检查是否是学生角色
    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const sessions = await prisma.flashcardSession.findMany({
      where: { studentId: me.id },
      orderBy: { completedAt: "desc" },
      take: 20, // 最近20条
    });

    return NextResponse.json({
      ok: true,
      sessions: sessions.map((s: { id: string; grade: string; subject: string; topic: string; difficulty: string; totalQuestions: number; correctCount: number; completedAt: Date }) => ({
        id: s.id,
        grade: s.grade,
        subject: s.subject,
        topic: s.topic,
        difficulty: s.difficulty,
        totalQuestions: s.totalQuestions,
        correctCount: s.correctCount,
        accuracy: s.totalQuestions > 0 ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0,
        completedAt: s.completedAt,
      })),
    });
  } catch (error) {
    console.error("获取闪卡练习历史失败:", error);
    return NextResponse.json({ ok: false, error: "获取失败" }, { status: 500 });
  }
}
