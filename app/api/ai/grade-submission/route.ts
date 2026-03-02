import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { gradeSubmission } from "@/lib/ai-grading/grader";
import type { RubricData } from "@/lib/ai-grading/types";

function getAIGradingDelegate() {
  const p = prisma as any;
  return p.aIGrading ?? p.aiGrading ?? null;
}

/**
 * POST /api/ai/grade-submission
 * AI批改单个提交
 */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const { submissionId } = await req.json();

    if (!submissionId) {
      return NextResponse.json(
        { ok: false, error: "缺少submissionId参数" },
        { status: 400 }
      );
    }

    // 获取提交记录(包含任务、学生、附件信息)
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        task: {
          include: {
            rubric: true,
          },
        },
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
          },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ ok: false, error: "提交不存在" }, { status: 404 });
    }

    // 验证权限(必须是任务创建者)
    if (submission.task.createdById !== me.id) {
      return NextResponse.json({ ok: false, error: "无权批改此提交" }, { status: 403 });
    }

    // 检查是否有Rubric
    if (!submission.task.rubric) {
      return NextResponse.json(
        { ok: false, error: "该任务尚未设置评分标准(Rubric),请先创建Rubric" },
        { status: 400 }
      );
    }

    const rubric: RubricData = {
      ...submission.task.rubric,
      dimensions: JSON.parse(submission.task.rubric.dimensions),
      subject: submission.task.rubric.subject ?? undefined,
      gradeLevel: submission.task.rubric.gradeLevel ?? undefined,
    };

    // 准备学生提交内容
    const studentContent = submission.content || submission.textContent || submission.answerText || "";
    if (!studentContent.trim() && submission.uploads.length === 0) {
      return NextResponse.json(
        { ok: false, error: "学生未提交任何内容(无文本也无附件)" },
        { status: 400 }
      );
    }

    // 准备附件列表
    const attachments = submission.uploads.map((upload) => ({
      filename: upload.filename,
      filepath: upload.filepath,
    }));

    // 获取练习题答题统计
    let practiceStats: { totalQuestions: number; correctCount: number; incorrectCount: number; accuracy: number } | undefined = undefined;
    const attempts = await prisma.taskQuestionAttempt.findMany({
      where: {
        submissionId: submission.id,
      },
      select: {
        isCorrect: true,
      }
    });

    if (attempts.length > 0) {
      const correctCount = attempts.filter(a => a.isCorrect).length;
      const incorrectCount = attempts.length - correctCount;
      practiceStats = {
        totalQuestions: attempts.length,
        correctCount,
        incorrectCount,
        accuracy: correctCount / attempts.length,
      };
      console.log(`练习题统计: ${correctCount}/${attempts.length} 正确率=${(practiceStats.accuracy * 100).toFixed(1)}%`);
    }

    console.log(`开始AI批改: 提交ID=${submissionId}, 学生=${submission.user.name}`);

    // 调用AI批改
    const { result, metadata } = await gradeSubmission({
      taskTitle: submission.task.title,
      taskDescription: submission.task.description || "",
      rubric,
      studentContent,
      attachments,
      practiceStats,
    });

    console.log(`AI批改完成: 总分=${result.totalScore}/${rubric.totalPoints}`);

    // 保存AI批改记录
    const aiGradingDelegate = getAIGradingDelegate();
    if (!aiGradingDelegate) {
      throw new Error("AI grading model is not available on current Prisma client");
    }

    const aiGrading = await aiGradingDelegate.create({
      data: {
        submissionId,
        totalScore: result.totalScore,
        breakdown: JSON.stringify(result.breakdown),
        overallFeedback: result.overallFeedback,
        strengths: JSON.stringify(result.strengths),
        improvements: JSON.stringify(result.improvements),
        rawResponse: JSON.stringify(result),
        status: "completed",
        modelUsed: metadata.modelUsed,
        tokensUsed: metadata.tokensUsed,
        processingTime: metadata.processingTime,
        analyzedFiles: JSON.stringify(metadata.analyzedFiles),
      },
    });

    return NextResponse.json({
      ok: true,
      grading: {
        id: aiGrading.id,
        totalScore: aiGrading.totalScore,
        breakdown: JSON.parse(aiGrading.breakdown),
        overallFeedback: aiGrading.overallFeedback,
        strengths: JSON.parse(aiGrading.strengths || "[]"),
        improvements: JSON.parse(aiGrading.improvements || "[]"),
        metadata: {
          modelUsed: aiGrading.modelUsed,
          tokensUsed: aiGrading.tokensUsed,
          processingTime: aiGrading.processingTime,
        },
      },
      message: "AI批改完成",
    });
  } catch (error: any) {
    console.error("AI批改失败:", error);

    // 如果是已经开始批改,保存失败记录
    try {
      const { submissionId } = await req.json();
      if (submissionId) {
        const aiGradingDelegate = getAIGradingDelegate();
        if (!aiGradingDelegate) {
          throw new Error("AI grading model is not available on current Prisma client");
        }

        await aiGradingDelegate.create({
          data: {
            submissionId,
            totalScore: 0,
            breakdown: "[]",
            rawResponse: JSON.stringify({ error: error.message }),
            status: "failed",
            errorMessage: error.message,
            modelUsed: "unknown",
          },
        });
      }
    } catch (saveError) {
      console.error("保存失败记录时出错:", saveError);
    }

    return NextResponse.json(
      { ok: false, error: error.message || "AI批改失败" },
      { status: 500 }
    );
  }
}
