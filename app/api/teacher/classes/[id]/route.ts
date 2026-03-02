import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * GET /api/teacher/classes/[id]
 * 获取班级详情及学生的反馈和成绩数据
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const { id: classId } = await params;

  try {
    // 获取班级信息及学生列表
    const classData = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        students: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        taskTeachers: {
          select: { taskTeacherId: true },
        },
      },
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "Class not found" }, { status: 404 });
    }

    // 检查班级归属（创建者或协作教师）
    const isOwner = classData.teacherId === me.id;
    const isCollaborator = me.taskTeacher && classData.taskTeachers.some(
      t => t.taskTeacherId === me.taskTeacher!.id
    );
    const isAdmin = me.activeRole === "admin";

    if (!isOwner && !isCollaborator && !isAdmin) {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    // 获取所有学生的反馈记录（最近30天）
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const studentIds = classData.students.map((s) => s.id);

    const feedbacks = await prisma.feedback.findMany({
      where: {
        userId: { in: studentIds },
        createdAt: { gte: thirtyDaysAgo },
      },
      orderBy: {
        dateISO: "desc",
      },
    });

    // 获取所有学生的成绩数据（最近30天的已评分提交，只包含测验和考试类型）
    const submissions = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
        status: "graded",
        score: { not: null },
        gradedAt: { gte: thirtyDaysAgo },
        task: {
          type: { in: ["测验", "考试"] },
        },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            type: true,
            maxScore: true,
          },
        },
        taskQuestionAttempts: {
          select: {
            isCorrect: true,
          },
        },
      },
      orderBy: {
        gradedAt: "asc",
      },
    });

    // 获取所有学生的所有提交的练习题记录（用于补充已批改提交没有练习题记录的情况）
    const allSubmissionsWithAttempts = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
        taskQuestionAttempts: { some: {} }, // 只获取有练习题记录的提交
      },
      select: {
        userId: true,
        taskId: true,
        taskQuestionAttempts: {
          select: {
            questionId: true,
            attemptNumber: true,
            isCorrect: true,
          },
          orderBy: { attemptNumber: "desc" }, // 按尝试次数降序，方便取最后一次
        },
      },
    });

    // 构建 userId+taskId -> 练习题记录 的映射（每道题只统计最后一次尝试）
    const practiceMap = new Map<string, { questionId: string; isCorrect: boolean }[]>();
    for (const sub of allSubmissionsWithAttempts) {
      const key = `${sub.userId}-${sub.taskId}`;
      // 按题目去重，只保留每道题的最后一次尝试（attemptNumber最大的）
      const questionMap = new Map<string, { questionId: string; isCorrect: boolean }>();
      for (const attempt of sub.taskQuestionAttempts) {
        // 由于已按attemptNumber降序排列，第一个遇到的就是最后一次尝试
        if (!questionMap.has(attempt.questionId)) {
          questionMap.set(attempt.questionId, { questionId: attempt.questionId, isCorrect: attempt.isCorrect });
        }
      }
      practiceMap.set(key, Array.from(questionMap.values()));
    }

    // 获取所有学生的闪卡练习数据（最近30天）
    const flashcardSessions = await prisma.flashcardSession.findMany({
      where: {
        studentId: { in: studentIds },
        completedAt: { gte: thirtyDaysAgo },
      },
      orderBy: {
        completedAt: "desc",
      },
    });

    // 预先构建索引 Map，避免对每个学生重复 filter
    const feedbacksByStudent = new Map<string, typeof feedbacks>();
    for (const f of feedbacks) {
      if (!feedbacksByStudent.has(f.userId)) feedbacksByStudent.set(f.userId, []);
      feedbacksByStudent.get(f.userId)!.push(f);
    }
    const submissionsByStudent = new Map<string, typeof submissions>();
    for (const s of submissions) {
      if (!submissionsByStudent.has(s.userId)) submissionsByStudent.set(s.userId, []);
      submissionsByStudent.get(s.userId)!.push(s);
    }
    const flashcardsByStudent = new Map<string, typeof flashcardSessions>();
    for (const f of flashcardSessions) {
      if (!flashcardsByStudent.has(f.studentId)) flashcardsByStudent.set(f.studentId, []);
      flashcardsByStudent.get(f.studentId)!.push(f);
    }

    // 按学生分组整理反馈和成绩
    const studentsData = classData.students.map((student) => {
      const studentFeedbacks = feedbacksByStudent.get(student.id) || [];
      const studentSubmissions = submissionsByStudent.get(student.id) || [];
      const studentFlashcards = flashcardsByStudent.get(student.id) || [];

      const grades = studentSubmissions.map((sub) => {
        // 计算练习题正确率 - 优先使用当前提交的记录，否则从practiceMap获取同任务的练习记录
        let attempts = sub.taskQuestionAttempts || [];
        if (attempts.length === 0) {
          const key = `${sub.userId}-${sub.task.id}`;
          attempts = practiceMap.get(key) || [];
        }
        const totalQuestions = attempts.length;
        const correctCount = attempts.filter(a => a.isCorrect).length;
        const practiceAccuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : null;

        return {
          id: sub.id,
          date: sub.gradedAt ? new Date(sub.gradedAt).toISOString().split("T")[0] : "",
          score: sub.score || 0,
          maxScore: sub.task.maxScore,
          taskTitle: sub.task.title,
          taskId: sub.task.id,
          subject: sub.task.subject,
          taskType: sub.task.type,
          practiceAccuracy, // 练习题正确率
          practiceTotal: totalQuestions, // 练习题总数
          practiceCorrect: correctCount, // 正确数
        };
      });

      // 计算闪卡练习统计
      const flashcardStats = {
        totalSessions: studentFlashcards.length,
        totalQuestions: studentFlashcards.reduce((sum, s) => sum + s.totalQuestions, 0),
        correctCount: studentFlashcards.reduce((sum, s) => sum + s.correctCount, 0),
        accuracy: 0,
        lastPractice: studentFlashcards.length > 0 ? studentFlashcards[0].completedAt : null,
        subjects: [...new Set(studentFlashcards.map(s => s.subject))],
        difficulties: [...new Set(studentFlashcards.map(s => s.difficulty))],
      };
      if (flashcardStats.totalQuestions > 0) {
        flashcardStats.accuracy = Math.round((flashcardStats.correctCount / flashcardStats.totalQuestions) * 100);
      }

      return {
        id: student.id,
        email: student.email,
        name: student.name,
        feedbacks: studentFeedbacks,
        grades,
        flashcardStats,
        stats: {
          totalGrades: grades.length,
          averageScore: grades.length > 0
            ? Math.round(grades.reduce((sum, g) => sum + g.score, 0) / grades.length)
            : 0,
          totalFeedbacks: studentFeedbacks.length,
        },
      };
    });

    return NextResponse.json({
      ok: true,
      class: {
        id: classData.id,
        name: classData.name,
        code: classData.code,
        description: classData.description,
      },
      students: studentsData,
    });
  } catch (error: any) {
    console.error("获取班级详情失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
