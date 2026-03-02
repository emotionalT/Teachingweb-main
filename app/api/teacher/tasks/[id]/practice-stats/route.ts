import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

/**
 * GET /api/teacher/tasks/[id]/practice-stats
 * 获取任务中练习题的统计数据
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: taskId } = await params;
    const session = await getCurrentTaskTeacher();

    if (!session?.user?.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以查看统计数据" },
        { status: 403 }
      );
    }

    // 获取任务信息和所有提交
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        submissions: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            taskQuestionAttempts: {
              include: {
                question: {
                  select: {
                    id: true,
                    question: true,
                    type: true,
                    difficulty: true,
                  },
                },
              },
              orderBy: {
                attemptNumber: "asc",
              },
            },
          },
        },
        references: {
          where: {
            questionSetId: {
              not: null,
            },
          },
          include: {
            questionSet: {
              include: {
                questions: {
                  include: {
                    question: {
                      select: {
                        id: true,
                        question: true,
                        type: true,
                        difficulty: true,
                        correctAnswer: true,
                      },
                    },
                  },
                  orderBy: {
                    order: "asc",
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!task) {
      return NextResponse.json(
        { ok: false, error: "任务不存在" },
        { status: 404 }
      );
    }

    // 如果任务没有练习题引用,返回空数据
    const practiceReferences = task.references.filter((ref) => ref.questionSetId);
    if (practiceReferences.length === 0) {
      return NextResponse.json({
        ok: true,
        hasPractice: false,
        students: [],
        questionStats: [],
        overallStats: {
          totalStudents: 0,
          completedStudents: 0,
          averageAccuracy: 0,
          averageTime: 0,
        },
      });
    }

    // 获取所有题目
    const allQuestions = practiceReferences.flatMap((ref) =>
      ref.questionSet?.questions.map((q) => q.question) || []
    );
    type QuestionType = typeof allQuestions[0];
    const questionMap = new Map<string, QuestionType>(allQuestions.map((q) => [q.id, q]));

    // 统计每个学生的数据
    const studentStats = task.submissions.map((submission) => {
      const attempts = submission.taskQuestionAttempts;

      // 按题目分组
      const questionAttemptMap = new Map<
        string,
        Array<typeof attempts[0]>
      >();
      attempts.forEach((attempt) => {
        const existing = questionAttemptMap.get(attempt.questionId) || [];
        existing.push(attempt);
        questionAttemptMap.set(attempt.questionId, existing);
      });

      // 计算每道题的统计
      const questionResults = Array.from(questionAttemptMap.entries()).map(
        ([questionId, qAttempts]) => {
          const lastAttempt = qAttempts[qAttempts.length - 1];
          return {
            questionId,
            attempts: qAttempts.length,
            isCorrect: lastAttempt.isCorrect,
            totalTimeSpent: qAttempts.reduce(
              (sum, a) => sum + (a.timeSpent || 0),
              0
            ),
          };
        }
      );

      const totalQuestions = questionResults.length;
      const correctQuestions = questionResults.filter((q) => q.isCorrect).length;
      const accuracy = totalQuestions > 0 ? (correctQuestions / totalQuestions) * 100 : 0;

      return {
        student: {
          id: submission.user.id,
          name: submission.user.name,
          email: submission.user.email,
        },
        submissionId: submission.id,
        totalQuestions,
        correctQuestions,
        accuracy: Math.round(accuracy * 10) / 10,
        totalTime: submission.practiceTotalTime || 0,
        completedAt: submission.updatedAt,
        questionResults,
      };
    });

    // 预先按 questionId 构建索引，避免对每道题重复 flatMap + filter
    const attemptsByQuestion = new Map<string, Array<typeof task.submissions[0]["taskQuestionAttempts"][0]>>();
    for (const sub of task.submissions) {
      for (const attempt of sub.taskQuestionAttempts) {
        if (!attemptsByQuestion.has(attempt.questionId)) attemptsByQuestion.set(attempt.questionId, []);
        attemptsByQuestion.get(attempt.questionId)!.push(attempt);
      }
    }

    // 统计每道题的数据
    const questionStats = Array.from(questionMap.entries()).map(
      ([questionId, question]) => {
        const allAttemptsForQuestion = attemptsByQuestion.get(questionId) || [];

        // 按学生分组,每个学生的最后一次尝试
        const studentLastAttempts = new Map<string, typeof allAttemptsForQuestion[0]>();
        allAttemptsForQuestion.forEach((attempt) => {
          const existing = studentLastAttempts.get(attempt.submissionId);
          if (!existing || attempt.attemptNumber > existing.attemptNumber) {
            studentLastAttempts.set(attempt.submissionId, attempt);
          }
        });

        const totalAttempts = studentLastAttempts.size;
        const correctAttempts = Array.from(studentLastAttempts.values()).filter(
          (a) => a.isCorrect
        ).length;
        const accuracy = totalAttempts > 0 ? (correctAttempts / totalAttempts) * 100 : 0;

        // 平均尝试次数
        const avgAttemptCount =
          totalAttempts > 0
            ? Array.from(studentLastAttempts.values()).reduce(
                (sum, a) => sum + a.attemptNumber,
                0
              ) / totalAttempts
            : 0;

        return {
          questionId,
          question: question.question,
          type: question.type,
          difficulty: question.difficulty,
          totalAttempts,
          correctAttempts,
          accuracy: Math.round(accuracy * 10) / 10,
          avgAttemptCount: Math.round(avgAttemptCount * 10) / 10,
        };
      }
    );

    // 整体统计
    const totalStudents = task.submissions.length;
    const completedStudents = task.submissions.filter(
      (s) => s.practiceTotalTime !== null
    ).length;
    const averageAccuracy =
      studentStats.length > 0
        ? studentStats.reduce((sum, s) => sum + s.accuracy, 0) / studentStats.length
        : 0;
    const completedSubmissions = task.submissions.filter(
      (s) => s.practiceTotalTime !== null
    );
    const averageTime =
      completedSubmissions.length > 0
        ? completedSubmissions.reduce((sum, s) => sum + (s.practiceTotalTime || 0), 0) /
          completedSubmissions.length
        : 0;

    return NextResponse.json({
      ok: true,
      hasPractice: true,
      students: studentStats,
      questionStats,
      overallStats: {
        totalStudents,
        completedStudents,
        averageAccuracy: Math.round(averageAccuracy * 10) / 10,
        averageTime: Math.round(averageTime),
      },
    });
  } catch (error: any) {
    console.error("获取练习题统计失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取统计失败" },
      { status: 500 }
    );
  }
}
