import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

function toISODateOnly(v: unknown): string {
  if (!v) return "";
  try {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === "string") {
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
      return "";
    }
    return "";
  } catch {
    return "";
  }
}

function safeStr(v: unknown, fallback = ""): string {
  if (typeof v === "string") return v;
  if (v == null) return fallback;
  return String(v);
}

export async function GET(req: Request) {
  try {
    const me = await getCurrentUser();

    if (!me) {
      return NextResponse.json(
        { ok: false, error: "未登录" },
        { status: 401 }
      );
    }

    // 检查是否是学生角色
    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const currentUserId = me.id;

    // ✅ 只获取分配给该学生的任务，并且只显示已发布的任务
    // 检查是否要显示已归档的任务
    const url = new URL(req.url);
    const showArchived = url.searchParams.get("showArchived") === "true";

    const assignments = await prisma.assignment.findMany({
      where: {
        studentId: currentUserId,
        studentArchived: showArchived ? undefined : false, // ✅ 默认过滤掉已归档的任务
        task: {
          status: "PUBLISHED", // ✅ 只返回已发布的任务
        },
      },
      include: {
        task: true, // 包含任务详情
      },
      orderBy: [
        { task: { dueDate: "asc" } },
        { assignedAt: "desc" },
      ],
    });

    // ✅ 批量查询所有相关任务的最新提交记录（避免 N+1 查询）
    const taskIds = assignments.map((a) => a.task.id);
    const allSubmissions = await prisma.submission.findMany({
      where: {
        taskId: { in: taskIds },
        userId: currentUserId,
      },
      orderBy: { version: "desc" },
    });

    // 按 taskId 分组，取每个任务的最新提交（version 最大的）
    const latestSubmissionMap = new Map<string, typeof allSubmissions[number]>();
    for (const sub of allSubmissions) {
      if (!latestSubmissionMap.has(sub.taskId)) {
        latestSubmissionMap.set(sub.taskId, sub);
      }
    }

    const tasksWithStatus = assignments.map((assignment) => {
      const t = assignment.task;
      const due = toISODateOnly(assignment.dueDateOverride ?? t.dueDate ?? null);

      const latestSubmission = latestSubmissionMap.get(t.id) ?? null;

      const hasSubmissions = !!latestSubmission;
      const hasGrade =
        hasSubmissions &&
        latestSubmission.status === "graded" &&
        latestSubmission.score !== null;
      const needsResubmit = hasGrade && !!latestSubmission.needsResubmit;

      return {
        id: safeStr(t.id),
        title: safeStr(t.title, "（未命名任务）"),
        subject: safeStr(t.subject, ""),
        type: safeStr(t.type, "homework"),
        due,
        description: t.description ?? undefined,
        content: t.content ?? undefined,
        requireSubmission: t.requireSubmission ?? false,
        assignmentRequirement: t.assignmentRequirement ?? undefined,
        instructions: safeStr(t.description ?? t.content ?? "", ""),
        resources: t.resources ?? undefined,
        maxScore: t.maxScore ?? 100,
        archived: Boolean(t.archived ?? false),
        studentArchived: assignment.studentArchived,
        grade: latestSubmission?.score ?? undefined,
        hasSubmissions,
        hasGrade,
        needsResubmit,
        assignedAt: assignment.assignedAt.toISOString(),
      };
    });

    return NextResponse.json({ ok: true, tasks: tasksWithStatus });
  } catch (e: any) {
    console.error("GET /api/student/tasks error:", e);
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Unknown error" },
      { status: 500 }
    );
  }
}
