import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * GET /api/teacher/tasks/[id]/assignments
 * 获取任务的分配信息和可分配学生列表（按班级分组）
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

  const userId = me.id;

  try {
    // 获取创建的班级
    const ownedClasses = await prisma.class.findMany({
      where: {
        teacherId: userId,
        archived: false,
      },
      include: {
        students: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    // 获取作为协作教师加入的班级
    const taskTeacherId = me.taskTeacher?.id;

    let joinedClasses: typeof ownedClasses = [];
    if (taskTeacherId) {
      const joinedRelations = await prisma.classTaskTeacher.findMany({
        where: {
          taskTeacherId,
          class: { archived: false },
        },
        include: {
          class: {
            include: {
              students: {
                select: {
                  id: true,
                  email: true,
                  name: true,
                },
              },
            },
          },
        },
      });
      joinedClasses = joinedRelations.map(r => r.class);
    }

    // 合并并去重
    const ownedIds = new Set(ownedClasses.map(c => c.id));
    const classes = [
      ...ownedClasses,
      ...joinedClasses.filter(c => !ownedIds.has(c.id)),
    ];

    const assignments = await prisma.assignment.findMany({
      where: {
        taskId,
      },
      include: {
        student: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    const assignedStudentIds = new Set(assignments.map((a) => a.studentId));

    const classesWithStudents = classes.map((cls) => ({
      id: cls.id,
      name: cls.name,
      students: cls.students.map((s) => ({
        id: s.id,
        email: s.email,
        name: s.name,
        isAssigned: assignedStudentIds.has(s.id),
      })),
    }));

    return NextResponse.json({
      ok: true,
      classes: classesWithStudents,
      assignments: assignments.map((a) => ({
        id: a.id,
        studentId: a.studentId,
        student: a.student,
        assignedAt: a.assignedAt,
      })),
    });
  } catch (error: any) {
    console.error("获取分配信息失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取失败" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/teacher/tasks/[id]/assignments
 * 批量分配任务给学生
 */
export async function POST(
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
    const body = await req.json();
    const studentIds = body.studentIds as string[];

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return NextResponse.json({ ok: false, error: "缺少学生ID" }, { status: 400 });
    }

    const assignments = await Promise.all(
      studentIds.map((studentId) =>
        prisma.assignment.upsert({
          where: {
            taskId_studentId: {
              taskId,
              studentId,
            },
          },
          create: {
            taskId,
            studentId,
          },
          update: {},
        })
      )
    );

    return NextResponse.json({
      ok: true,
      message: `已分配给 ${assignments.length} 位学生`,
      count: assignments.length,
    });
  } catch (error: any) {
    console.error("分配任务失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "分配失败" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/teacher/tasks/[id]/assignments
 * 取消分配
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

  try {
    const body = await req.json();
    const studentId = body.studentId as string;

    if (!studentId) {
      return NextResponse.json({ ok: false, error: "缺少学生ID" }, { status: 400 });
    }

    await prisma.assignment.delete({
      where: {
        taskId_studentId: {
          taskId,
          studentId,
        },
      },
    });

    return NextResponse.json({
      ok: true,
      message: "已取消分配",
    });
  } catch (error: any) {
    console.error("取消分配失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "取消失败" },
      { status: 500 }
    );
  }
}