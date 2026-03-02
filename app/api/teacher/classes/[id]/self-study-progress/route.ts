import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ScopeSnapshotStatus } from "@prisma/client";

// GET - 获取班级自学进度总览
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 权限检查
    if (me.activeRole !== "task_teacher" && me.activeRole !== "in_class_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;

    // 获取班级
    const classData = await prisma.class.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        learningMode: true,
        teacherId: true,
        taskTeachers: {
          select: { taskTeacherId: true }
        },
        inClassTeachers: {
          select: { id: true }
        },
        students: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "班级不存在" }, { status: 404 });
    }

    // 检查权限
    const isOwner = classData.teacherId === me.id;
    const isTaskTeacher = me.taskTeacher && classData.taskTeachers.some(
      t => t.taskTeacherId === me.taskTeacher!.id
    );
    const isInClassTeacher = me.inClassTeacher && classData.inClassTeachers.some(
      t => t.id === me.inClassTeacher!.id
    );
    const isAdmin = me.activeRole === "admin";

    if (!isOwner && !isTaskTeacher && !isInClassTeacher && !isAdmin) {
      return NextResponse.json({ ok: false, error: "无权访问此班级" }, { status: 403 });
    }

    // 获取当前激活的快照
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: id,
        status: ScopeSnapshotStatus.ACTIVE
      },
      include: {
        items: {
          select: { sectionId: true }
        }
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json({
        ok: true,
        class: {
          id: classData.id,
          name: classData.name,
          learningMode: classData.learningMode
        },
        snapshot: null,
        students: [],
        message: "尚未配置可学习范围"
      });
    }

    const sectionIds = activeSnapshot.items.map(item => item.sectionId);
    const studentIds = classData.students.map(s => s.id);

    // 获取所有学习进度
    const summaries = await prisma.learningSummary.findMany({
      where: {
        classId: id,
        studentId: { in: studentIds },
        sectionId: { in: sectionIds }
      }
    });

    // 获取所有学生的练习会话统计
    const practiceSessions = await prisma.practiceSession.findMany({
      where: {
        studentId: { in: studentIds },
        sectionId: { in: sectionIds },
        status: "completed"
      },
      select: {
        studentId: true,
        totalQuestions: true,
        correct: true
      }
    });

    // 按学生分组练习统计
    const practiceStatsMap = new Map<string, { totalAttempts: number; totalQuestions: number; totalCorrect: number }>();
    for (const session of practiceSessions) {
      const existing = practiceStatsMap.get(session.studentId) || { totalAttempts: 0, totalQuestions: 0, totalCorrect: 0 };
      practiceStatsMap.set(session.studentId, {
        totalAttempts: existing.totalAttempts + 1,
        totalQuestions: existing.totalQuestions + session.totalQuestions,
        totalCorrect: existing.totalCorrect + session.correct
      });
    }

    // 预先按学生构建索引，避免对每个学生重复 filter
    const summariesByStudent = new Map<string, typeof summaries>();
    for (const s of summaries) {
      if (!summariesByStudent.has(s.studentId)) summariesByStudent.set(s.studentId, []);
      summariesByStudent.get(s.studentId)!.push(s);
    }

    // 按学生分组
    const studentProgress = classData.students.map(student => {
      const studentSummaries = summariesByStudent.get(student.id) || [];
      const completedSections = studentSummaries.filter(s => s.sectionCompleted).length;
      const startedSections = studentSummaries.filter(s => s.totalActiveSeconds > 0).length;
      const totalActiveSeconds = studentSummaries.reduce((sum, s) => sum + s.totalActiveSeconds, 0);

      const lastActivity = studentSummaries
        .filter(s => s.lastHeartbeatAt)
        .sort((a, b) => (b.lastHeartbeatAt?.getTime() || 0) - (a.lastHeartbeatAt?.getTime() || 0))[0];

      const practiceStats = practiceStatsMap.get(student.id) || { totalAttempts: 0, totalQuestions: 0, totalCorrect: 0 };
      const averageCorrectRate = practiceStats.totalQuestions > 0
        ? practiceStats.totalCorrect / practiceStats.totalQuestions
        : null;

      return {
        student: {
          id: student.id,
          name: student.name,
          email: student.email
        },
        progress: {
          totalSections: sectionIds.length,
          startedSections,
          completedSections,
          completionRate: sectionIds.length > 0 ? completedSections / sectionIds.length : 0,
          totalActiveSeconds,
          totalActiveMinutes: Math.floor(totalActiveSeconds / 60),
          lastActivity: lastActivity?.lastHeartbeatAt || null,
          practiceAttempts: practiceStats.totalAttempts,
          practiceCorrectRate: averageCorrectRate
        }
      };
    });

    // 按完成率排序
    studentProgress.sort((a, b) => b.progress.completionRate - a.progress.completionRate);

    // 班级整体统计
    const classStats = {
      totalStudents: studentIds.length,
      totalSections: sectionIds.length,
      averageCompletionRate: studentProgress.length > 0
        ? studentProgress.reduce((sum, s) => sum + s.progress.completionRate, 0) / studentProgress.length
        : 0,
      studentsWithProgress: studentProgress.filter(s => s.progress.startedSections > 0).length,
      studentsCompleted: studentProgress.filter(s => s.progress.completionRate === 1).length
    };

    return NextResponse.json({
      ok: true,
      class: {
        id: classData.id,
        name: classData.name,
        learningMode: classData.learningMode
      },
      snapshot: {
        id: activeSnapshot.id,
        effectiveAt: activeSnapshot.effectiveAt,
        sectionCount: sectionIds.length
      },
      stats: classStats,
      students: studentProgress
    });
  } catch (error: any) {
    console.error("获取班级进度失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
