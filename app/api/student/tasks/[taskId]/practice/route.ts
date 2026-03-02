import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * POST /api/student/tasks/[taskId]/practice
 * 开始练习题
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const user = await getCurrentUser();

    if (!user || user.role !== "student") {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const userId = user.id;

    // 检查任务是否存在并已分配给该学生
    const assignment = await prisma.assignment.findUnique({
      where: {
        taskId_studentId: {
          taskId: taskId,
          studentId: userId,
        },
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { ok: false, error: "任务不存在或未分配给您" },
        { status: 404 }
      );
    }

    // 查找或创建提交记录
    let submission = await prisma.submission.findFirst({
      where: {
        taskId: taskId,
        userId: userId,
      },
      orderBy: {
        version: "desc",
      },
      include: {
        uploads: true,
      },
    });

    if (!submission) {
      // 创建新提交
      submission = await prisma.submission.create({
        data: {
          taskId: taskId,
          userId: userId,
          practiceStartTime: new Date(),
          status: "submitted",
        },
        include: {
          uploads: true,
        },
      });
    } else if (!submission.practiceStartTime) {
      // 更新开始时间
      submission = await prisma.submission.update({
        where: { id: submission.id },
        data: {
          practiceStartTime: new Date(),
        },
        include: {
          uploads: true,
        },
      });
    }

    // 即使最新submission已经有content或uploads，也复用它
    // 因为答题次数是全局限制的，学生可以继续在同一个submission上答题

    // 获取所有历史答题记录（跨所有版本）以计算每道题的尝试次数
    const allUserSubmissions = await prisma.submission.findMany({
      where: {
        taskId: taskId,
        userId: userId,
      },
      select: {
        id: true,
      },
    });

    const allSubmissionIds = allUserSubmissions.map(s => s.id);

    // 查询所有答题记录
    const allAttempts = await prisma.taskQuestionAttempt.findMany({
      where: {
        submissionId: { in: allSubmissionIds },
      },
      select: {
        questionId: true,
        attemptNumber: true,
      },
    });

    // 按题目分组统计尝试次数（取每道题的最大attemptNumber）
    const attemptsByQuestion: Record<string, number> = {};
    allAttempts.forEach(att => {
      if (!attemptsByQuestion[att.questionId] || attemptsByQuestion[att.questionId] < att.attemptNumber) {
        attemptsByQuestion[att.questionId] = att.attemptNumber;
      }
    });

    // 计算全局尝试次数（所有题目中最大的尝试次数）
    const maxAttemptNumber = Object.values(attemptsByQuestion).length > 0
      ? Math.max(...Object.values(attemptsByQuestion))
      : 0;

    return NextResponse.json({
      ok: true,
      submissionId: submission.id,
      startTime: submission.practiceStartTime,
      attemptsByQuestion, // 返回每道题已使用的尝试次数
      globalAttemptNumber: maxAttemptNumber, // 返回全局尝试次数（用于前端初始化）
    });
  } catch (error: any) {
    console.error("开始练习题失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "开始练习题失败" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/student/tasks/[taskId]/practice
 * 提交练习题答案
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const user = await getCurrentUser();

    if (!user || user.role !== "student") {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const userId = user.id;
    const body = await req.json();
    const { questionId, answer, submissionId } = body;

    if (!questionId || !answer || !submissionId) {
      return NextResponse.json(
        { ok: false, error: "缺少必要参数" },
        { status: 400 }
      );
    }

    // 验证提交记录
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
    });

    if (!submission || submission.userId !== userId || submission.taskId !== taskId) {
      return NextResponse.json(
        { ok: false, error: "提交记录不存在或无权访问" },
        { status: 403 }
      );
    }

    // 获取题目信息
    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      return NextResponse.json(
        { ok: false, error: "题目不存在" },
        { status: 404 }
      );
    }

    // 检查该题已有的尝试次数（跨所有版本）
    // 获取该学生在该任务中所有版本的提交
    const allUserSubmissions = await prisma.submission.findMany({
      where: {
        taskId: taskId,
        userId: userId,
      },
      select: {
        id: true,
      },
    });

    const allSubmissionIds = allUserSubmissions.map(s => s.id);

    // 查询该学生对这道题的所有历史尝试（跨越所有版本）
    const existingAttempts = await prisma.taskQuestionAttempt.findMany({
      where: {
        submissionId: { in: allSubmissionIds },
        questionId: questionId,
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    if (existingAttempts.length >= 3) {
      return NextResponse.json(
        { ok: false, error: "已达到最大尝试次数(3次)" },
        { status: 400 }
      );
    }

    // 计算是否正确
    let isCorrect = false;
    if (question.type === "choice") {
      // 选择题 - 比较选项
      const options = question.options ? JSON.parse(question.options) : [];
      const correctOption = options.find((opt: any) => opt.isCorrect);
      isCorrect = answer.trim().toUpperCase() === correctOption?.label?.trim().toUpperCase();
    } else {
      // 其他题型 - 比较文本答案
      const correctAnswer = question.correctAnswer || "";
      isCorrect = answer.trim().toLowerCase() === correctAnswer.trim().toLowerCase();
    }

    // 计算本次尝试耗时 (如果有前一次尝试,从前一次开始算;否则从开始时间算)
    const lastAttempt = existingAttempts.length > 0 ? existingAttempts[existingAttempts.length - 1] : null;
    const startTime = lastAttempt ? lastAttempt.createdAt : (submission.practiceStartTime || new Date());
    const timeSpent = Math.floor((Date.now() - startTime.getTime()) / 1000);

    // 创建答题记录（attemptNumber 基于全局尝试次数）
    const attempt = await prisma.taskQuestionAttempt.create({
      data: {
        submissionId: submissionId,
        questionId: questionId,
        attemptNumber: existingAttempts.length + 1, // 这是全局的第几次尝试
        answer: answer,
        isCorrect: isCorrect,
        timeSpent: timeSpent,
      },
    });

    return NextResponse.json({
      ok: true,
      attempt: {
        ...attempt,
        explanation: isCorrect ? question.explanation : null, // 只有答对才返回解析
      },
      isCorrect: isCorrect,
      attemptsRemaining: 3 - (existingAttempts.length + 1),
      correctAnswer: existingAttempts.length + 1 >= 3 && !isCorrect ? question.correctAnswer : null, // 用完3次才显示答案
    });
  } catch (error: any) {
    console.error("提交练习题答案失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "提交答案失败" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/student/tasks/[taskId]/practice
 * 完成练习题,计算总耗时
 */
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const { taskId } = await params;
    const user = await getCurrentUser();

    if (!user || user.role !== "student") {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const userId = user.id;
    const body = await req.json();
    const { submissionId, totalTime: clientTotalTime } = body;

    if (!submissionId) {
      return NextResponse.json(
        { ok: false, error: "缺少submissionId" },
        { status: 400 }
      );
    }

    // 验证提交记录
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
    });

    if (!submission || submission.userId !== userId || submission.taskId !== taskId) {
      return NextResponse.json(
        { ok: false, error: "提交记录不存在或无权访问" },
        { status: 403 }
      );
    }

    // 优先使用客户端传递的时间（前端计时器），否则使用服务器端计算
    let totalTime: number;
    if (typeof clientTotalTime === "number" && clientTotalTime >= 0) {
      totalTime = clientTotalTime;
    } else if (submission.practiceStartTime) {
      totalTime = Math.floor((Date.now() - submission.practiceStartTime.getTime()) / 1000);
    } else {
      return NextResponse.json(
        { ok: false, error: "未找到练习开始时间" },
        { status: 400 }
      );
    }

    // 更新提交记录
    const updatedSubmission = await prisma.submission.update({
      where: { id: submissionId },
      data: {
        practiceTotalTime: totalTime,
        status: "submitted",
      },
    });

    return NextResponse.json({
      ok: true,
      totalTime: totalTime,
      submission: updatedSubmission,
    });
  } catch (error: any) {
    console.error("完成练习题失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "完成练习题失败" },
      { status: 500 }
    );
  }
}
