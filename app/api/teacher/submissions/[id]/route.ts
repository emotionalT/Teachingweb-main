import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * PATCH /api/teacher/submissions/[id]
 * 批改提交（更新分数、反馈、状态）
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: submissionId } = await params;
  const me = await getCurrentUser();

  if (!me) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { score, feedback, needsResubmit, status } = body;

    // 验证提交是否存在
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        task: {
          select: {
            createdById: true,
            maxScore: true,
          },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ ok: false, error: "提交不存在" }, { status: 404 });
    }

    // 验证是否是任务创建者
    if (submission.task.createdById !== me.id) {
      return NextResponse.json({ ok: false, error: "无权批改此提交" }, { status: 403 });
    }

    // 验证分数范围
    if (score !== null && score !== undefined) {
      const scoreNum = parseFloat(score);
      if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > submission.task.maxScore) {
        return NextResponse.json(
          { ok: false, error: `分数必须在 0 到 ${submission.task.maxScore} 之间` },
          { status: 400 }
        );
      }
    }

    // 更新提交记录
    const updated = await prisma.submission.update({
      where: { id: submissionId },
      data: {
        score: score !== null && score !== undefined ? parseFloat(score) : null,
        feedback: feedback || null,
        needsResubmit: needsResubmit === true,
        status: status || "graded",
        gradedAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      submission: updated,
      message: "批改成功",
    });
  } catch (error: any) {
    console.error("批改提交失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "批改失败" },
      { status: 500 }
    );
  }
}