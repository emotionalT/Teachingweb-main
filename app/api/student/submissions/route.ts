// app/api/student/submissions/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * GET /api/student/submissions?taskId=xxx
 * 返回：当前用户对该任务的所有提交历史
 */
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    // 检查是否是学生角色
    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const url = new URL(req.url);
    const taskId = url.searchParams.get("taskId");
    const userId = me.id;

    if (!taskId) {
      return NextResponse.json({ ok: false, error: "缺少 taskId" }, { status: 400 });
    }

    const submissions = await prisma.submission.findMany({
      where: { taskId, userId },
      orderBy: { createdAt: "desc" },
      include: {
        task: {
          select: {
            title: true,
            subject: true,
            maxScore: true,
          },
        },
        uploads: true,
      },
    });

    // 整理数据格式
    const submissionsWithFiles = submissions.map(sub => ({
      id: sub.id,
      version: sub.version,
      textContent: sub.content || sub.textContent,
      filesArray: sub.uploads || [],
      status: sub.status,
      score: sub.score,
      feedback: sub.feedback,
      gradedAt: sub.gradedAt,
      createdAt: sub.createdAt,
      needsResubmit: sub.needsResubmit || false,
      maxScore: sub.task.maxScore,
    }));

    return NextResponse.json({ ok: true, submissions: submissionsWithFiles });
  } catch (err: any) {
    console.error("GET /api/student/submissions error", err);
    return NextResponse.json(
      { ok: false, error: err?.message ?? "获取失败" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/student/submissions
 * body: { taskId: string; textContent: string; files?: Array }
 * 创建新提交（支持文本和文件）
 */
export async function POST(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    // 检查是否是学生角色
    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const userId = me.id;

    const body = await req.json().catch(() => null);
    const taskId = body?.taskId;
    const textContent = body?.textContent || body?.content || "";
    const files = Array.isArray(body?.files) ? body.files : [];

    if (!taskId) {
      return NextResponse.json({ ok: false, error: "缺少 taskId" }, { status: 400 });
    }

    // 检查任务是否存在
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        title: true,
        requireSubmission: true,
        assignmentRequirement: true,
      },
    });

    if (!task) {
      return NextResponse.json({ ok: false, error: "任务不存在" }, { status: 404 });
    }

    const hasTextContent = typeof textContent === "string" && textContent.trim().length > 0;
    const hasFiles = files.length > 0;

    if (task.requireSubmission && !hasTextContent && !hasFiles) {
      return NextResponse.json(
        { ok: false, error: "该任务要求提交作业内容（文字或附件）" },
        { status: 400 }
      );
    }

    // 获取该任务的最新提交版本号
    const latestSubmission = await prisma.submission.findFirst({
      where: { userId, taskId },
      orderBy: { version: "desc" },
    });

    const newVersion = latestSubmission ? latestSubmission.version + 1 : 1;
    const taskSnapshot = JSON.stringify({
      version: 1,
      taskId: task.id,
      taskTitle: task.title,
      requireSubmission: task.requireSubmission === true,
      assignmentRequirement: task.assignmentRequirement ?? null,
      capturedAt: new Date().toISOString(),
    });

    // 创建提交记录
    const submission = await prisma.submission.create({
      data: {
        userId,
        taskId,
        content: textContent,
        textContent: textContent, // 兼容字段
        taskSnapshot,
        status: "submitted",
        version: newVersion,
      },
    });

    // 如果有文件，更新Upload记录关联到此提交
    if (files && Array.isArray(files) && files.length > 0) {
      const fileIds = files.map((f: any) => f.id).filter(Boolean);
      if (fileIds.length > 0) {
        await prisma.upload.updateMany({
          where: {
            id: { in: fileIds },
          },
          data: {
            submissionId: submission.id,
          },
        });
      }
    }

    return NextResponse.json({
      ok: true,
      submission: {
        ...submission,
        filesArray: files,
      },
    });
  } catch (err: any) {
    console.error("POST /api/student/submissions error", err);
    return NextResponse.json(
      { ok: false, error: err?.message ?? "提交失败" },
      { status: 500 }
    );
  }
}
