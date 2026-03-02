import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode } from "@prisma/client";

// GET - 获取班级学习模式
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 权限检查：task_teacher 或 admin
    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;

    // 获取班级
    const classData = await prisma.class.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        learningMode: true,
        teacherId: true,
        taskTeachers: {
          select: { taskTeacherId: true }
        }
      }
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "班级不存在" }, { status: 404 });
    }

    // 检查班级归属（创建者或协作教师）
    const isOwner = classData.teacherId === me.id;
    const isCollaborator = me.taskTeacher && classData.taskTeachers.some(
      t => t.taskTeacherId === me.taskTeacher!.id
    );
    const isAdmin = me.activeRole === "admin";

    if (!isOwner && !isCollaborator && !isAdmin) {
      return NextResponse.json({ ok: false, error: "无权访问此班级" }, { status: 403 });
    }

    return NextResponse.json({
      ok: true,
      learningMode: classData.learningMode,
      className: classData.name
    });
  } catch (error: any) {
    console.error("获取学习模式失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH - 设置班级学习模式
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 权限检查：task_teacher 或 admin
    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { learningMode } = body;

    // 验证学习模式
    if (!learningMode || !Object.values(LearningMode).includes(learningMode)) {
      return NextResponse.json(
        { ok: false, error: "无效的学习模式，应为 NORMAL 或 SELF_STUDY" },
        { status: 400 }
      );
    }

    // 获取班级
    const classData = await prisma.class.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        learningMode: true,
        teacherId: true,
        taskTeachers: {
          select: { taskTeacherId: true }
        }
      }
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "班级不存在" }, { status: 404 });
    }

    // 检查班级归属
    const isOwner = classData.teacherId === me.id;
    const isCollaborator = me.taskTeacher && classData.taskTeachers.some(
      t => t.taskTeacherId === me.taskTeacher!.id
    );
    const isAdmin = me.activeRole === "admin";

    if (!isOwner && !isCollaborator && !isAdmin) {
      return NextResponse.json({ ok: false, error: "无权修改此班级" }, { status: 403 });
    }

    // 更新学习模式
    const updated = await prisma.class.update({
      where: { id },
      data: { learningMode },
      select: {
        id: true,
        name: true,
        learningMode: true
      }
    });

    return NextResponse.json({
      ok: true,
      learningMode: updated.learningMode,
      className: updated.name,
      message: `班级学习模式已更新为 ${learningMode === "SELF_STUDY" ? "自学模式" : "任务驱动模式"}`
    });
  } catch (error: any) {
    console.error("更新学习模式失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
