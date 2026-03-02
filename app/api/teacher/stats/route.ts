import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const classId = url.searchParams.get("classId");

  try {
    const taskTeacherId = me.taskTeacher?.id;

    // 获取所有可访问的班级（自有 + 协作）
    const allAccessibleClassIds = new Set<string>();

    const ownedClasses = await prisma.class.findMany({
      where: { teacherId: me.id, archived: false },
      select: { id: true },
    });
    ownedClasses.forEach(c => allAccessibleClassIds.add(c.id));

    if (taskTeacherId) {
      const collabRelations = await prisma.classTaskTeacher.findMany({
        where: { taskTeacherId, class: { archived: false } },
        select: { classId: true },
      });
      collabRelations.forEach(r => allAccessibleClassIds.add(r.classId));
    }

    let classIds: string[];

    if (classId) {
      if (!allAccessibleClassIds.has(classId)) {
        return NextResponse.json({ ok: false, error: "class not found" }, { status: 404 });
      }
      classIds = [classId];
    } else {
      classIds = Array.from(allAccessibleClassIds);
    }

    const classCount = classId ? 1 : classIds.length;

    const studentCount = classIds.length > 0
      ? await prisma.user.count({
          where: { studentClassId: { in: classIds } },
        })
      : 0;

    const studentIds = classIds.length > 0
      ? (await prisma.user.findMany({
          where: { studentClassId: { in: classIds } },
          select: { id: true },
        })).map(s => s.id)
      : [];

    const taskWhere: any = {
      createdById: me.id,
      archived: false,
    };
    if (classId && studentIds.length > 0) {
      taskWhere.assignments = { some: { studentId: { in: studentIds } } };
    }

    const [draftCount, publishedCount] = await Promise.all([
      prisma.task.count({ where: { ...taskWhere, status: "DRAFT" } }),
      prisma.task.count({ where: { ...taskWhere, status: "PUBLISHED" } }),
    ]);

    const taskCount = {
      draft: draftCount,
      published: publishedCount,
      total: draftCount + publishedCount,
    };

    const teacherTasks = await prisma.task.findMany({
      where: taskWhere,
      select: { id: true },
    });
    const taskIds = teacherTasks.map((t) => t.id);

    let pendingGradeCount = 0;
    if (taskIds.length > 0) {
      const submissionWhere: any = { taskId: { in: taskIds } };
      if (classId && studentIds.length > 0) {
        submissionWhere.userId = { in: studentIds };
      }

      const allSubmissions = await prisma.submission.findMany({
        where: submissionWhere,
        select: {
          id: true,
          taskId: true,
          userId: true,
          status: true,
          version: true,
        },
        orderBy: [
          { taskId: "asc" },
          { userId: "asc" },
          { version: "desc" },
        ],
      });

      const latestSubmissionsMap = new Map<string, any>();
      allSubmissions.forEach((sub) => {
        const key = `${sub.taskId}-${sub.userId}`;
        if (!latestSubmissionsMap.has(key)) {
          latestSubmissionsMap.set(key, sub);
        }
      });

      const latestSubmissions = Array.from(latestSubmissionsMap.values());
      pendingGradeCount = latestSubmissions.filter(s => s.status === "submitted").length;
    }

    return NextResponse.json({
      ok: true,
      stats: {
        classCount,
        studentCount,
        taskCount,
        pendingGradeCount,
      },
    });
  } catch (error: any) {
    console.error("获取统计数据失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取统计失败" },
      { status: 500 }
    );
  }
}
