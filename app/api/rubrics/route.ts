import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { RubricData } from "@/lib/ai-grading/types";

/**
 * POST /api/rubrics
 * 创建或更新任务的Rubric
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
    const body = await req.json();
    const { taskId, rubricData, aiGenerated = false, aiPrompt } = body;

    if (!taskId || !rubricData) {
      return NextResponse.json(
        { ok: false, error: "缺少必需参数: taskId, rubricData" },
        { status: 400 }
      );
    }

    // 验证任务是否存在且属于当前用户
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true, createdById: true, maxScore: true },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    if (task.createdById !== me.id) {
      return NextResponse.json({ ok: false, error: "无权操作此任务" }, { status: 403 });
    }

    // 验证Rubric数据
    const rubric: RubricData = rubricData;
    if (!rubric.dimensions || rubric.dimensions.length === 0) {
      return NextResponse.json({ ok: false, error: "Rubric必须包含至少一个维度" }, { status: 400 });
    }

    const totalPoints = rubric.dimensions.reduce((sum, dim) => sum + dim.points, 0);
    if (totalPoints !== task.maxScore) {
      return NextResponse.json(
        { ok: false, error: `Rubric总分(${totalPoints})必须等于任务总分(${task.maxScore})` },
        { status: 400 }
      );
    }

    // 检查是否已存在Rubric
    const existing = await prisma.rubric.findUnique({
      where: { taskId },
    });

    let savedRubric;
    if (existing) {
      // 更新现有Rubric
      savedRubric = await prisma.rubric.update({
        where: { taskId },
        data: {
          dimensions: JSON.stringify(rubric.dimensions),
          totalPoints: rubric.totalPoints,
          subject: rubric.subject || null,
          gradeLevel: rubric.gradeLevel || null,
          aiGenerated,
          aiPrompt: aiPrompt || null,
        },
      });
    } else {
      // 创建新Rubric
      savedRubric = await prisma.rubric.create({
        data: {
          taskId,
          dimensions: JSON.stringify(rubric.dimensions),
          totalPoints: rubric.totalPoints,
          subject: rubric.subject || null,
          gradeLevel: rubric.gradeLevel || null,
          aiGenerated,
          aiPrompt: aiPrompt || null,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      rubric: {
        ...savedRubric,
        dimensions: JSON.parse(savedRubric.dimensions),
      },
      message: existing ? "Rubric已更新" : "Rubric已创建",
    });
  } catch (error: any) {
    console.error("保存Rubric失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "保存失败" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/rubrics?taskId=xxx
 * 获取任务的Rubric
 */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get("taskId");

    if (!taskId) {
      return NextResponse.json({ ok: false, error: "缺少taskId参数" }, { status: 400 });
    }

    // 验证任务权限
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { createdById: true },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    if (task.createdById !== me.id) {
      return NextResponse.json({ ok: false, error: "无权查看此任务" }, { status: 403 });
    }

    // 获取Rubric
    const rubric = await prisma.rubric.findUnique({
      where: { taskId },
    });

    if (!rubric) {
      return NextResponse.json({ ok: true, rubric: null });
    }

    return NextResponse.json({
      ok: true,
      rubric: {
        ...rubric,
        dimensions: JSON.parse(rubric.dimensions),
      },
    });
  } catch (error: any) {
    console.error("获取Rubric失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取失败" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/rubrics?taskId=xxx
 * 删除任务的Rubric
 */
export async function DELETE(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get("taskId");

    if (!taskId) {
      return NextResponse.json({ ok: false, error: "缺少taskId参数" }, { status: 400 });
    }

    // 验证任务权限
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { createdById: true },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    if (task.createdById !== me.id) {
      return NextResponse.json({ ok: false, error: "无权操作此任务" }, { status: 403 });
    }

    // 删除Rubric
    await prisma.rubric.delete({
      where: { taskId },
    });

    return NextResponse.json({
      ok: true,
      message: "Rubric已删除",
    });
  } catch (error: any) {
    console.error("删除Rubric失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "删除失败" },
      { status: 500 }
    );
  }
}
