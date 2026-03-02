import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

type SubmissionTaskSnapshot = {
  version?: number;
  taskId?: string;
  taskTitle?: string;
  requireSubmission?: boolean;
  assignmentRequirement?: string | null;
  capturedAt?: string;
};

function parseTaskSnapshot(raw: string | null | undefined): SubmissionTaskSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as SubmissionTaskSnapshot;
  } catch {
    return null;
  }
}

/**
 * GET /api/teacher/tasks/[id]/submissions
 * 获取某个任务的所有提交记录（包含学生信息）
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: taskId } = await params;
  const me = await getCurrentUser();

  if (!me) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    // 验证任务是否属于该教师
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        title: true,
        subject: true,
        maxScore: true,
        type: true,
        description: true,
        content: true,
        resources: true,
        requireSubmission: true,
        assignmentRequirement: true,
        createdById: true,
        rubric: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    if (task.createdById !== me.id) {
      return NextResponse.json({ ok: false, error: "无权查看此任务" }, { status: 403 });
    }

    // 获取所有提交记录（只取每个学生的最新版本）
    const allSubmissions = await prisma.submission.findMany({
      where: { taskId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        uploads: {
          select: {
            id: true,
            filename: true,
            filepath: true,
            mimetype: true,
            size: true,
          },
        },
        taskQuestionAttempts: {
          include: {
            question: {
              select: {
                id: true,
                type: true,
                question: true,
                correctAnswer: true,
                options: true,
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
        aiGradings: {
          select: {
            id: true,
            totalScore: true,
            breakdown: true,
            overallFeedback: true,
            strengths: true,
            improvements: true,
            status: true,
            adopted: true,
            createdAt: true,
            processingTime: true,
            modelUsed: true,
          },
          orderBy: {
            createdAt: "desc", // 最新的在前
          },
        },
      },
      orderBy: [
        { userId: "asc" },
        { version: "desc" },
      ],
    });

    // 按学生分组，只保留每个学生的最新版本
    const latestSubmissionsMap = new Map<string, any>();
    allSubmissions.forEach((sub) => {
      if (!latestSubmissionsMap.has(sub.userId)) {
        latestSubmissionsMap.set(sub.userId, sub);
      }
    });

    const submissions = Array.from(latestSubmissionsMap.values());

    // 按提交时间排序：最早的在前（这样点"下一个"就是按时间顺序）
    submissions.sort((a, b) => {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    // 整理数据格式
    const formattedSubmissions = submissions.map((sub) => {
      // 获取当前提交的答题记录
      let currentAttempts = sub.taskQuestionAttempts;
      let practiceTotalTime = sub.practiceTotalTime || 0;

      // 如果当前版本没有练习题数据，查找该学生之前版本的练习题数据
      if (currentAttempts.length === 0) {
        const studentPreviousSubmissions = allSubmissions.filter(
          s => s.userId === sub.userId && s.version < sub.version
        ).sort((a, b) => b.version - a.version); // 按版本倒序，最新的在前

        // 找到第一个有答题记录的版本
        const submissionWithAttempts = studentPreviousSubmissions.find(
          s => s.taskQuestionAttempts.length > 0
        );

        if (submissionWithAttempts) {
          currentAttempts = submissionWithAttempts.taskQuestionAttempts;
          practiceTotalTime = submissionWithAttempts.practiceTotalTime || 0;
        }
      }

      // 按题目分组练习题答题记录，但只保留每道题的最后一次尝试
      const questionLastAttemptMap = new Map<string, any>();
      currentAttempts.forEach((attempt: any) => {
        const questionId = attempt.questionId;
        const existing = questionLastAttemptMap.get(questionId);

        // 如果这道题还没有记录，或者当前尝试的attemptNumber更大，就更新
        if (!existing || attempt.attemptNumber > existing.attemptNumber) {
          questionLastAttemptMap.set(questionId, attempt);
        }
      });

      // 整理成每题的统计信息（只使用最后一次尝试的结果）
      const practiceAttempts = Array.from(questionLastAttemptMap.entries()).map(([questionId, lastAttempt]) => {
        const question = lastAttempt.question;

        return {
          questionId,
          questionType: question.type,
          questionText: question.question,
          correctAnswer: question.correctAnswer,
          options: question.options,
          totalAttempts: lastAttempt.attemptNumber, // 使用attemptNumber表示总尝试次数
          isCorrect: lastAttempt.isCorrect,
          lastAnswer: lastAttempt.answer,
          attempts: [{
            attemptNumber: lastAttempt.attemptNumber,
            answer: lastAttempt.answer,
            isCorrect: lastAttempt.isCorrect,
            timeSpent: lastAttempt.timeSpent,
            createdAt: lastAttempt.createdAt,
          }],
        };
      });

      // 计算总用时：只累加每道题最后一次尝试的时间
      if (!practiceTotalTime && questionLastAttemptMap.size > 0) {
        practiceTotalTime = Array.from(questionLastAttemptMap.values()).reduce(
          (sum: number, attempt: any) => sum + (attempt.timeSpent || 0),
          0
        );
      }

      const taskSnapshot = parseTaskSnapshot(sub.taskSnapshot);
      const requireSubmission =
        typeof taskSnapshot?.requireSubmission === "boolean"
          ? taskSnapshot.requireSubmission
          : !!task.requireSubmission;
      const assignmentRequirement =
        typeof taskSnapshot?.assignmentRequirement === "string"
          ? taskSnapshot.assignmentRequirement
          : task.assignmentRequirement;

      return {
        id: sub.id,
        studentId: sub.userId,
        studentName: sub.user.name,
        studentEmail: sub.user.email,
        content: sub.content || sub.textContent || "",
        attachments: sub.uploads.map((upload: any) => ({
          id: upload.id,
          filename: upload.filename,
          url: upload.filepath, // filepath already contains /uploads/filename
          size: upload.size,
          mimetype: upload.mimetype,
        })),
        practiceAttempts: practiceAttempts,
        practiceTotalTime: practiceTotalTime,
        aiGradings: sub.aiGradings?.map((grading: any) => ({
          id: grading.id,
          totalScore: grading.totalScore,
          breakdown: JSON.parse(grading.breakdown),
          overallFeedback: grading.overallFeedback,
          strengths: JSON.parse(grading.strengths || "[]"),
          improvements: JSON.parse(grading.improvements || "[]"),
          status: grading.status,
          adopted: grading.adopted,
          createdAt: grading.createdAt,
          processingTime: grading.processingTime,
          modelUsed: grading.modelUsed,
        })) || [],
        status: sub.status,
        score: sub.score,
        feedback: sub.feedback,
        needsResubmit: sub.needsResubmit,
        requireSubmission,
        assignmentRequirement,
        taskSnapshotCapturedAt: taskSnapshot?.capturedAt || null,
        createdAt: sub.createdAt,
      };
    });

    return NextResponse.json({
      ok: true,
      task: {
        id: task.id,
        title: task.title,
        subject: task.subject,
        maxScore: task.maxScore,
        type: task.type,
        description: task.description,
        content: task.content,
        resources: task.resources,
        requireSubmission: task.requireSubmission,
        assignmentRequirement: task.assignmentRequirement,
        hasRubric: !!task.rubric,
      },
      submissions: formattedSubmissions,
    });
  } catch (error: any) {
    console.error("获取提交列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取失败" },
      { status: 500 }
    );
  }
}
