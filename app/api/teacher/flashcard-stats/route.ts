import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/teacher/flashcard-stats - 获取学生闪卡练习统计
export async function GET(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    // 检查是否是教师角色
    if (me.activeRole !== "task_teacher" && me.activeRole !== "in_class_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "仅教师可用" }, { status: 403 });
    }

    const url = new URL(req.url);
    const studentId = url.searchParams.get("studentId");
    const classId = url.searchParams.get("classId");
    const days = parseInt(url.searchParams.get("days") || "7");

    const dateFrom = new Date();
    dateFrom.setDate(dateFrom.getDate() - days);

    // 构建查询条件
    interface WhereCondition {
      completedAt: { gte: Date };
      studentId?: string;
      student?: { studentClassId: string };
    }

    const where: WhereCondition = {
      completedAt: { gte: dateFrom },
    };

    if (studentId) {
      where.studentId = studentId;
    } else if (classId) {
      where.student = { studentClassId: classId };
    }

    // 获取练习记录
    const sessions = await prisma.flashcardSession.findMany({
      where,
      include: {
        student: {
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
        },
      },
      orderBy: { completedAt: "desc" },
    });

    // 按学生聚合统计
    const studentStats = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        className: string | null;
        totalSessions: number;
        totalQuestions: number;
        correctCount: number;
        subjects: Set<string>;
        lastPractice: Date | null;
      }
    >();

    for (const session of sessions) {
      const key = session.studentId;
      if (!studentStats.has(key)) {
        studentStats.set(key, {
          studentId: session.studentId,
          studentName: session.student.name || session.student.email,
          className: session.student.studentClass?.name || null,
          totalSessions: 0,
          totalQuestions: 0,
          correctCount: 0,
          subjects: new Set(),
          lastPractice: null,
        });
      }
      const stat = studentStats.get(key)!;
      stat.totalSessions++;
      stat.totalQuestions += session.totalQuestions;
      stat.correctCount += session.correctCount;
      stat.subjects.add(session.subject);
      if (!stat.lastPractice || session.completedAt > stat.lastPractice) {
        stat.lastPractice = session.completedAt;
      }
    }

    // 转换为数组
    const stats = Array.from(studentStats.values()).map((s) => ({
      studentId: s.studentId,
      studentName: s.studentName,
      className: s.className,
      totalSessions: s.totalSessions,
      totalQuestions: s.totalQuestions,
      correctCount: s.correctCount,
      accuracy: s.totalQuestions > 0 ? Math.round((s.correctCount / s.totalQuestions) * 100) : 0,
      subjects: Array.from(s.subjects),
      lastPractice: s.lastPractice,
    }));

    // 按总练习数排序
    stats.sort((a, b) => b.totalSessions - a.totalSessions);

    return NextResponse.json({
      ok: true,
      stats,
      period: days,
    });
  } catch (error) {
    console.error("获取闪卡练习统计失败:", error);
    return NextResponse.json({ ok: false, error: "获取失败" }, { status: 500 });
  }
}
