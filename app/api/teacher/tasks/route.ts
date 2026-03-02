import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/* ---------------- GET ---------------- */
/**
 * 获取教师任务列表
 * /api/teacher/tasks?status=all|DRAFT|PUBLISHED&archived=0|1
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const archived = url.searchParams.get("archived") === "1";
    const status = url.searchParams.get("status");
    const showAllStatus = status === "all" || !status;

    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 检查是否是任务教师或管理员
    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const userId = me.id;

    const where: any = {
      archived,
      createdById: userId, // ✅ MVP：教师只看自己创建的任务
    };

    if (!showAllStatus && (status === "DRAFT" || status === "PUBLISHED")) {
      where.status = status;
    }

    const tasks = await prisma.task.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
    });

    return NextResponse.json({ ok: true, tasks });
  } catch (error: any) {
    console.error("获取任务列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error?.message || "获取任务列表失败" },
      { status: 500 }
    );
  }
}

/* ---------------- POST ---------------- */
/**
 * 创建任务（默认为草稿 DRAFT）
 */
export async function POST(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 检查是否是任务教师或管理员
    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const userId = me.id;

    const body = await req.json().catch(() => null);
    if (!body?.title) {
      return NextResponse.json({ ok: false, error: "missing title" }, { status: 400 });
    }

    const requireSubmission = body.requireSubmission === true;
    const assignmentRequirement = body.assignmentRequirement
      ? String(body.assignmentRequirement).trim()
      : "";

    const task = await prisma.task.create({
      data: {
        title: String(body.title).trim(),
        subject: body.subject ? String(body.subject).trim() : "",
        type: body.type ? String(body.type).trim() : "练习",
        description: body.description ? String(body.description).trim() : null,
        content: body.content ? String(body.content).trim() : null,
        resources: body.resources ?? null,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        requireSubmission,
        assignmentRequirement: requireSubmission ? assignmentRequirement || null : null,
        maxScore:
          typeof body.maxScore === "number" && !Number.isNaN(body.maxScore)
            ? Math.max(0, Math.round(body.maxScore))
            : 100, // ✅ 总分
        archived: false,
        createdById: userId,
      },
    });

    return NextResponse.json({ ok: true, task });
  } catch (error: any) {
    console.error("创建任务失败:", error);
    return NextResponse.json(
      { ok: false, error: error?.message || "创建任务失败" },
      { status: 500 }
    );
  }
}
