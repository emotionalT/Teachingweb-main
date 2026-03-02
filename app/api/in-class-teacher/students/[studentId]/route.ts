import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> }
) {
  try {
    const { studentId } = await params;
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    // 获取随堂教师及其班级
    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
      include: {
        class: {
          include: {
            students: { select: { id: true } },
          },
        },
      },
    });

    if (!inClassTeacher?.class) {
      return NextResponse.json({ error: "Not assigned to a class" }, { status: 403 });
    }

    // 验证学生是否属于该班级
    const isInClass = inClassTeacher.class.students.some(s => s.id === studentId);
    if (!isInClass) {
      return NextResponse.json({ error: "Student not in your class" }, { status: 403 });
    }

    // 获取学生信息
    const student = await prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    // 获取学生的所有任务分配
    const assignments = await prisma.assignment.findMany({
      where: { studentId },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            dueDate: true,
            maxScore: true,
            status: true,
          },
        },
      },
    });

    // 获取学生的所有提交
    const submissions = await prisma.submission.findMany({
      where: { userId: studentId },
      select: {
        id: true,
        taskId: true,
        status: true,
        score: true,
        createdAt: true,
        gradedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // 构建提交映射（最新提交）
    const submissionMap = new Map<string, typeof submissions[0]>();
    submissions.forEach(sub => {
      if (!submissionMap.has(sub.taskId)) {
        submissionMap.set(sub.taskId, sub);
      }
    });

    // 获取学生所有提交的练习题记录（用于计算练习正确率）
    const allSubmissionsWithAttempts = await prisma.submission.findMany({
      where: {
        userId: studentId,
        taskQuestionAttempts: { some: {} },
      },
      select: {
        taskId: true,
        taskQuestionAttempts: {
          select: {
            questionId: true,
            attemptNumber: true,
            isCorrect: true,
          },
          orderBy: { attemptNumber: "desc" },
        },
      },
    });

    // 构建练习题映射（每道题只统计最后一次尝试）
    const practiceMap = new Map<string, { questionId: string; isCorrect: boolean }[]>();
    for (const sub of allSubmissionsWithAttempts) {
      const existing = practiceMap.get(sub.taskId) || [];
      const questionMap = new Map<string, { questionId: string; isCorrect: boolean }>();
      // 先把已有的放入map
      for (const item of existing) {
        questionMap.set(item.questionId, item);
      }
      // 添加新的（由于按attemptNumber降序，第一个遇到的就是最后一次尝试）
      for (const attempt of sub.taskQuestionAttempts) {
        if (!questionMap.has(attempt.questionId)) {
          questionMap.set(attempt.questionId, { questionId: attempt.questionId, isCorrect: attempt.isCorrect });
        }
      }
      practiceMap.set(sub.taskId, Array.from(questionMap.values()));
    }

    // 组装任务列表
    const tasks = assignments
      .filter(a => a.task.status === "PUBLISHED")
      .map(a => {
        const submission = submissionMap.get(a.task.id);
        // 从practiceMap获取练习题记录（已按questionId去重）
        const attempts = practiceMap.get(a.task.id) || [];
        const practiceTotal = attempts.length;
        const practiceCorrect = attempts.filter(att => att.isCorrect).length;
        const practiceAccuracy = practiceTotal > 0 ? Math.round((practiceCorrect / practiceTotal) * 100) : null;

        return {
          id: a.task.id,
          title: a.task.title,
          subject: a.task.subject,
          dueDate: a.task.dueDate?.toISOString() || null,
          maxScore: a.task.maxScore,
          assignedAt: a.assignedAt.toISOString(),
          submission: submission ? {
            id: submission.id,
            status: submission.status,
            score: submission.score,
            submittedAt: submission.createdAt.toISOString(),
            gradedAt: submission.gradedAt?.toISOString() || null,
            practiceTotal,
            practiceCorrect,
            practiceAccuracy,
          } : null,
        };
      });

    // 分类任务
    const pendingTasks = tasks.filter(t => !t.submission);
    const submittedTasks = tasks.filter(t => t.submission && t.submission.status === "submitted");
    const gradedTasks = tasks.filter(t => t.submission && t.submission.status === "graded");

    // 获取学生的反馈
    const feedbacks = await prisma.feedback.findMany({
      where: { userId: studentId },
      select: {
        id: true,
        mood: true,
        difficulty: true,
        selfScore: true,
        notes: true,
        dateISO: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    // 获取教师对该学生的笔记
    const notes = await prisma.teacherNote.findMany({
      where: {
        teacherId: inClassTeacher.id,
        studentId,
      },
      select: {
        id: true,
        content: true,
        severity: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // 计算成绩统计
    const gradedWithScores = gradedTasks.filter(t => t.submission?.score !== null);
    const avgScore = gradedWithScores.length > 0
      ? Math.round(
          gradedWithScores.reduce((sum, t) => sum + (t.submission?.score || 0), 0) /
          gradedWithScores.length * 10
        ) / 10
      : null;

    // 获取学生成绩趋势（所有已批改任务按时间排序）
    const gradedSubmissions = await prisma.submission.findMany({
      where: {
        userId: studentId,
        status: "graded",
        score: { not: null },
      },
      select: {
        score: true,
        gradedAt: true,
        task: {
          select: {
            title: true,
            maxScore: true,
          },
        },
      },
      orderBy: { gradedAt: "asc" },
      take: 20,
    });

    const gradeTrend = gradedSubmissions
      .filter(sub => sub.gradedAt !== null)
      .map(sub => ({
        date: sub.gradedAt!.toISOString().split("T")[0],
        taskTitle: sub.task.title,
        score: sub.score!,
        maxScore: sub.task.maxScore,
        percentage: Math.round((sub.score! / sub.task.maxScore) * 100),
      }));

    // 获取闪卡练习统计（最近30天）
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const flashcardSessions = await prisma.flashcardSession.findMany({
      where: {
        studentId,
        completedAt: { gte: thirtyDaysAgo },
      },
      orderBy: { completedAt: "desc" },
    });

    const flashcardStats = {
      totalSessions: flashcardSessions.length,
      totalQuestions: flashcardSessions.reduce((sum, s) => sum + s.totalQuestions, 0),
      correctCount: flashcardSessions.reduce((sum, s) => sum + s.correctCount, 0),
      accuracy: 0,
      lastPractice: flashcardSessions.length > 0 ? flashcardSessions[0].completedAt.toISOString() : null,
      subjects: [...new Set(flashcardSessions.map(s => s.subject))],
      difficulties: [...new Set(flashcardSessions.map(s => s.difficulty))],
    };
    if (flashcardStats.totalQuestions > 0) {
      flashcardStats.accuracy = Math.round((flashcardStats.correctCount / flashcardStats.totalQuestions) * 100);
    }

    return NextResponse.json({
      ok: true,
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        joinedAt: student.createdAt.toISOString(),
      },
      stats: {
        totalTasks: tasks.length,
        pendingCount: pendingTasks.length,
        submittedCount: submittedTasks.length,
        gradedCount: gradedTasks.length,
        averageScore: avgScore,
      },
      pendingTasks,
      submittedTasks,
      gradedTasks,
      feedbacks: feedbacks.map(f => ({
        id: f.id,
        mood: f.mood,
        difficulty: f.difficulty,
        selfScore: f.selfScore,
        notes: f.notes,
        date: f.dateISO,
        createdAt: f.createdAt.toISOString(),
      })),
      notes: notes.map(n => ({
        id: n.id,
        content: n.content,
        severity: n.severity,
        createdAt: n.createdAt.toISOString(),
      })),
      gradeTrend,
      flashcardStats,
    });
  } catch (error) {
    console.error("Get student detail error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
