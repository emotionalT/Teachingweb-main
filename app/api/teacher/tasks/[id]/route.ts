import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * PATCH /api/teacher/tasks/[id]
 * 更新任务（发布/撤回/归档等）
 */
export async function PATCH(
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

  const userId = me.id;

  try {
    const body = await req.json();

    // 验证任务是否属于该教师
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { createdById: true },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    if (task.createdById !== userId) {
      return NextResponse.json({ ok: false, error: "无权修改此任务" }, { status: 403 });
    }

    const updateData: Record<string, any> = {};

    if (body.title !== undefined) updateData.title = String(body.title).trim();
    if (body.subject !== undefined) updateData.subject = String(body.subject).trim();
    if (body.type !== undefined) updateData.type = String(body.type).trim();
    if (body.description !== undefined) {
      const v = body.description ? String(body.description).trim() : "";
      updateData.description = v || null;
    }
    if (body.content !== undefined) {
      const v = body.content ? String(body.content).trim() : "";
      updateData.content = v || null;
    }
    if (body.resources !== undefined) updateData.resources = body.resources ?? null;
    if (body.maxScore !== undefined) {
      const score = Number(body.maxScore);
      if (!Number.isNaN(score)) updateData.maxScore = Math.max(0, Math.round(score));
    }
    if (body.dueDate !== undefined) {
      updateData.dueDate = body.dueDate ? new Date(body.dueDate) : null;
    }
    if (body.archived !== undefined) updateData.archived = Boolean(body.archived);
    if (body.status !== undefined) {
      updateData.status = body.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
      updateData.publishedAt = body.status === "PUBLISHED" ? new Date() : null;
    }
    if (body.requireSubmission !== undefined) {
      updateData.requireSubmission = body.requireSubmission === true;
    }
    if (body.assignmentRequirement !== undefined) {
      const v = body.assignmentRequirement ? String(body.assignmentRequirement).trim() : "";
      updateData.assignmentRequirement = v || null;
    }
    if (updateData.requireSubmission === false && body.assignmentRequirement === undefined) {
      updateData.assignmentRequirement = null;
    }

    // 更新任务
    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: updateData,
    });

    return NextResponse.json({
      ok: true,
      task: updatedTask,
    });
  } catch (error: any) {
    console.error("更新任务失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "更新失败" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/teacher/tasks/[id]
 * 删除任务（级联删除分配和提交记录）
 */
export async function DELETE(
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

  const userId = me.id;

  try {
    // 验证任务是否属于该教师
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { createdById: true },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    if (task.createdById !== userId) {
      return NextResponse.json({ ok: false, error: "无权删除此任务" }, { status: 403 });
    }

    // 删除任务（会级联删除分配和提交记录）
    await prisma.task.delete({
      where: { id: taskId },
    });

    return NextResponse.json({
      ok: true,
      message: "任务已删除",
    });
  } catch (error: any) {
    console.error("删除任务失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "删除失败" },
      { status: 500 }
    );
  }
}
