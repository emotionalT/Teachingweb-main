import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * POST /api/student/tasks/[taskId]/archive
 * 学生归档/取消归档任务
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const { taskId } = await params;
  const me = await getCurrentUser();

  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  // 检查是否是学生角色
  if (me.activeRole !== "student") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { archived } = body; // true 或 false

    // 查找或创建 Assignment 记录
    const assignment = await prisma.assignment.upsert({
      where: {
        taskId_studentId: {
          taskId,
          studentId: me.id,
        },
      },
      update: {
        studentArchived: archived === true,
      },
      create: {
        taskId,
        studentId: me.id,
        studentArchived: archived === true,
      },
    });

    return NextResponse.json({
      ok: true,
      archived: assignment.studentArchived,
      message: assignment.studentArchived ? "任务已归档" : "任务已取消归档",
    });
  } catch (error: any) {
    console.error("归档任务失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "操作失败" },
      { status: 500 }
    );
  }
}
