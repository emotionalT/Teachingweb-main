import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/teacher/flashcard-stats/[studentId] - 获取特定学生的闪卡练习详情
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    // 检查是否是教师角色
    if (me.activeRole !== "task_teacher" && me.activeRole !== "in_class_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "仅教师可用" }, { status: 403 });
    }

    const { studentId } = await params;

    // 获取学生信息
    const student = await prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        name: true,
        email: true,
        studentClass: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ ok: false, error: "学生不存在" }, { status: 404 });
    }

    // 获取练习记录
    const sessions = await prisma.flashcardSession.findMany({
      where: { studentId },
      orderBy: { completedAt: "desc" },
      take: 50, // 最近50条
    });

    interface FlashcardSessionType {
      id: string;
      grade: string;
      subject: string;
      topic: string;
      difficulty: string;
      totalQuestions: number;
      correctCount: number;
      completedAt: Date;
      results: string;
    }

    // 解析结果
    const sessionsWithDetails = sessions.map((s: FlashcardSessionType) => {
      let results: unknown[] = [];
      try {
        results = JSON.parse(s.results);
      } catch {
        results = [];
      }
      return {
        id: s.id,
        grade: s.grade,
        subject: s.subject,
        topic: s.topic,
        difficulty: s.difficulty,
        totalQuestions: s.totalQuestions,
        correctCount: s.correctCount,
        accuracy: s.totalQuestions > 0 ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0,
        completedAt: s.completedAt,
        results, // 详细的每题作答记录
      };
    });

    // 统计概览
    const totalSessions = sessions.length;
    const totalQuestions = sessions.reduce((sum: number, s: FlashcardSessionType) => sum + s.totalQuestions, 0);
    const totalCorrect = sessions.reduce((sum: number, s: FlashcardSessionType) => sum + s.correctCount, 0);
    const subjects = [...new Set(sessions.map((s: FlashcardSessionType) => s.subject))];

    return NextResponse.json({
      ok: true,
      student: {
        id: student.id,
        name: student.name || student.email,
        className: student.studentClass?.name || null,
      },
      summary: {
        totalSessions,
        totalQuestions,
        totalCorrect,
        accuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
        subjects,
      },
      sessions: sessionsWithDetails,
    });
  } catch (error) {
    console.error("获取学生闪卡练习详情失败:", error);
    return NextResponse.json({ ok: false, error: "获取失败" }, { status: 500 });
  }
}
