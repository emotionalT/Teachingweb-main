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
 * POST /api/ai/grade-batch
 * 批量AI批改多个提交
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
    const { submissionIds } = await req.json();

    if (!submissionIds || !Array.isArray(submissionIds) || submissionIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: "请提供submissionIds数组" },
        { status: 400 }
      );
    }

    console.log(`开始批量AI批改: ${submissionIds.length}个提交`);

    const results: Array<{
      submissionId: string;
      success: boolean;
      gradingId?: string;
      totalScore?: number;
      error?: string;
    }> = [];

    // 串行处理(避免并发过多导致API限流)
    for (const submissionId of submissionIds) {
      try {
        console.log(`\n批改提交: ${submissionId}`);

        // 获取提交记录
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
          results.push({
            submissionId,
            success: false,
            error: "提交不存在",
          });
          continue;
        }

        // 验证权限
        if (submission.task.createdById !== me.id) {
          results.push({
            submissionId,
            success: false,
            error: "无权批改此提交",
          });
          continue;
        }

        // 检查Rubric
        if (!submission.task.rubric) {
          results.push({
            submissionId,
            success: false,
            error: "任务未设置Rubric",
          });
          continue;
        }

        const rubric: RubricData = {
          ...submission.task.rubric,
          dimensions: JSON.parse(submission.task.rubric.dimensions),
          subject: submission.task.rubric.subject ?? undefined,
          gradeLevel: submission.task.rubric.gradeLevel ?? undefined,
        };

        // 准备内容
        const studentContent = submission.content || submission.textContent || submission.answerText || "";
        if (!studentContent.trim() && submission.uploads.length === 0) {
          results.push({
            submissionId,
            success: false,
            error: "学生未提交任何内容",
          });
          continue;
        }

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
          practiceStats = {
            totalQuestions: attempts.length,
            correctCount,
            incorrectCount: attempts.length - correctCount,
            accuracy: correctCount / attempts.length,
          };
        }

        // 调用AI批改
        const { result, metadata } = await gradeSubmission({
          taskTitle: submission.task.title,
          taskDescription: submission.task.description || "",
          rubric,
          studentContent,
          attachments,
          practiceStats,
        });

        console.log(`  批改完成: 总分=${result.totalScore}/${rubric.totalPoints}`);

        // 保存批改记录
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

        results.push({
          submissionId,
          success: true,
          gradingId: aiGrading.id,
          totalScore: result.totalScore,
        });
      } catch (error: any) {
        console.error(`  批改失败:`, error);

        // 保存失败记录
        try {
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
        } catch (saveError) {
          console.error("保存失败记录时出错:", saveError);
        }

        results.push({
          submissionId,
          success: false,
          error: error.message,
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    console.log(`\n批量批改完成: 成功${successCount}, 失败${failCount}`);

    return NextResponse.json({
      ok: true,
      results,
      summary: {
        total: results.length,
        success: successCount,
        failed: failCount,
      },
      message: `批量批改完成: 成功${successCount}个, 失败${failCount}个`,
    });
  } catch (error: any) {
    console.error("批量批改失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "批量批改失败" },
      { status: 500 }
    );
  }
}
