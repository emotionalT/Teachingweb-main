import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

function isoDateLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * GET /api/teacher/dashboard
 * 教师仪表盘数据：待办、动态、反馈、截止、趋势
 */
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
    // ── Phase 1: 确定范围 ──
    const taskTeacherId = me.taskTeacher?.id;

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

    const students =
      classIds.length > 0
        ? await prisma.user.findMany({
            where: { studentClassId: { in: classIds } },
            select: { id: true, name: true },
          })
        : [];
    const studentIds = students.map((s) => s.id);

    const taskWhere: any = { createdById: me.id, archived: false };
    if (classId && studentIds.length > 0) {
      taskWhere.assignments = { some: { studentId: { in: studentIds } } };
    }

    const teacherTasks = await prisma.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        title: true,
        subject: true,
        type: true,
        status: true,
        dueDate: true,
      },
    });
    const taskIds = teacherTasks.map((t) => t.id);
    const publishedTasks = teacherTasks.filter((t) => t.status === "PUBLISHED");

    // ── Phase 2: 批量获取 ──
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);
    const tomorrowEnd = new Date(tomorrowStart);
    tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);
    const sevenDaysFromNow = new Date(todayStart);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    const todayISO = isoDateLocal(now);

    const [allSubmissions, todayFeedbacks, assignments] = await Promise.all([
      taskIds.length > 0
        ? prisma.submission.findMany({
            where: {
              taskId: { in: taskIds },
              ...(classId && studentIds.length > 0 ? { userId: { in: studentIds } } : {}),
            },
            select: {
              id: true,
              taskId: true,
              userId: true,
              status: true,
              version: true,
              createdAt: true,
              user: { select: { id: true, name: true } },
              task: { select: { id: true, title: true } },
            },
            orderBy: [
              { taskId: "asc" },
              { userId: "asc" },
              { version: "desc" },
            ],
          })
        : Promise.resolve([]),

      studentIds.length > 0
        ? prisma.feedback.findMany({
            where: {
              userId: { in: studentIds },
              dateISO: todayISO,
            },
            select: {
              mood: true,
              selfScore: true,
              helpNeeded: true,
            },
          })
        : Promise.resolve([]),

      taskIds.length > 0
        ? prisma.assignment.findMany({
            where: {
              taskId: { in: taskIds },
              ...(classId && studentIds.length > 0 ? { studentId: { in: studentIds } } : {}),
            },
            select: { taskId: true, studentId: true },
          })
        : Promise.resolve([]),
    ]);

    // ── Phase 3: Latest submissions map ──
    const latestMap = new Map<string, (typeof allSubmissions)[0]>();
    allSubmissions.forEach((sub) => {
      const key = `${sub.taskId}-${sub.userId}`;
      if (!latestMap.has(key)) latestMap.set(key, sub);
    });
    const latestSubmissions = Array.from(latestMap.values());

    // ── Phase 4: 各区块聚合 ──

    // == TODO ==
    const pendingCount = latestSubmissions.filter(
      (s) => s.status === "submitted"
    ).length;
    const dueTomorrowCount = publishedTasks.filter(
      (t) =>
        t.dueDate && t.dueDate >= tomorrowStart && t.dueDate < tomorrowEnd
    ).length;
    const helpRequestCount = todayFeedbacks.filter(
      (f) => f.helpNeeded
    ).length;
    const draftCount = teacherTasks.filter(
      (t) => t.status === "DRAFT"
    ).length;

    // == ACTIVITY FEED (最近 5 条提交) ==
    const recentActivity = [...allSubmissions]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 5)
      .map((s) => ({
        studentName: s.user.name || "未命名",
        taskTitle: s.task.title,
        taskId: s.task.id,
        time: s.createdAt.toISOString(),
      }));

    // == FEEDBACK SUMMARY ==
    const feedbackCount = todayFeedbacks.length;
    const withScore = todayFeedbacks.filter((f) => f.selfScore !== null);
    const avgSelfScore =
      withScore.length > 0
        ? Math.round(
            (withScore.reduce((sum, f) => sum + (f.selfScore ?? 0), 0) /
              withScore.length) *
              10
          ) / 10
        : null;

    const moodDistribution: Record<string, number> = {};
    todayFeedbacks.forEach((f) => {
      if (f.mood) {
        moodDistribution[f.mood] = (moodDistribution[f.mood] || 0) + 1;
      }
    });

    // == DEADLINES (未来 7 天截止的任务) ==
    const assignmentCountByTask = new Map<string, number>();
    const submittedCountByTask = new Map<string, number>();
    assignments.forEach((a) => {
      assignmentCountByTask.set(
        a.taskId,
        (assignmentCountByTask.get(a.taskId) || 0) + 1
      );
    });
    latestSubmissions.forEach((s) => {
      submittedCountByTask.set(
        s.taskId,
        (submittedCountByTask.get(s.taskId) || 0) + 1
      );
    });

    const deadlines = publishedTasks
      .filter(
        (t) =>
          t.dueDate && t.dueDate >= todayStart && t.dueDate <= sevenDaysFromNow
      )
      .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
      .slice(0, 4)
      .map((t) => {
        const total = assignmentCountByTask.get(t.id) || 0;
        const submitted = submittedCountByTask.get(t.id) || 0;
        const daysLeft = Math.ceil(
          (t.dueDate!.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );
        return {
          id: t.id,
          title: t.title,
          subject: t.subject,
          type: t.type,
          dueDate: t.dueDate!.toISOString(),
          totalAssigned: total,
          submittedCount: submitted,
          urgency: daysLeft <= 1 ? ("soon" as const) : ("ok" as const),
        };
      });

    // == WEEKLY CHART (过去 7 天每日提交数) ==
    const dayLabels = [
      "周日",
      "周一",
      "周二",
      "周三",
      "周四",
      "周五",
      "周六",
    ];
    const weeklyChart: {
      label: string;
      count: number;
      isToday: boolean;
    }[] = [];
    const todayDayStr = todayISO;

    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - i);
      const nextD = new Date(d);
      nextD.setDate(nextD.getDate() + 1);
      const dayStr = isoDateLocal(d);

      const count = allSubmissions.filter(
        (s) => s.createdAt >= d && s.createdAt < nextD
      ).length;

      weeklyChart.push({
        label: dayLabels[d.getDay()],
        count,
        isToday: dayStr === todayDayStr,
      });
    }

    return NextResponse.json({
      ok: true,
      todo: { pendingCount, dueTomorrowCount, helpRequestCount, draftCount },
      recentActivity,
      feedbackSummary: {
        feedbackCount,
        totalStudents: studentIds.length,
        avgSelfScore,
        moodDistribution,
        helpAlerts: helpRequestCount,
      },
      deadlines,
      weeklyChart,
    });
  } catch (error: any) {
    console.error("获取仪表盘数据失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取仪表盘数据失败" },
      { status: 500 }
    );
  }
}
