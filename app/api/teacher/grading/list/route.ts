import { NextResponse } from "next/server";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const me = await getCurrentUser();

    // 检查用户是否有任务教师或管理员角色
    if (!me || (!hasRole(me, "task_teacher") && !hasRole(me, "admin"))) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 403 });
    }

    // 获取该教师的所有任务的所有提交
    const allSubmissions = await prisma.submission.findMany({
      where: {
        task: {
          createdById: me.id,
          status: "PUBLISHED", // Only show submissions for published tasks
          archived: false, // Don't show submissions for archived tasks
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            maxScore: true,
            status: true,
            archived: true,
          },
        },
      },
      orderBy: [
        { taskId: "asc" },
        { userId: "asc" },
        { version: "desc" },
      ],
    });

    // Group by taskId + userId and keep only the latest version
    const latestSubmissionsMap = new Map<string, any>();
    allSubmissions.forEach((sub) => {
      const key = `${sub.taskId}-${sub.userId}`;
      if (!latestSubmissionsMap.has(key)) {
        latestSubmissionsMap.set(key, sub);
      }
    });

    const latestSubmissions = Array.from(latestSubmissionsMap.values());

    // Sort by createdAt descending
    latestSubmissions.sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    // 格式化数据
    const formattedSubmissions = latestSubmissions.map((sub) => ({
      id: sub.id,
      taskId: sub.task.id,
      taskTitle: sub.task.title,
      taskSubject: sub.task.subject,
      taskMaxScore: sub.task.maxScore,
      studentId: sub.user.id,
      studentName: sub.user.name || sub.user.email,
      studentEmail: sub.user.email,
      content: sub.content,
      status: sub.status,
      createdAt: sub.createdAt.toISOString(),
    }));

    return NextResponse.json({
      ok: true,
      submissions: formattedSubmissions,
    });
  } catch (error: any) {
    console.error("获取提交列表失败:", error);
    console.error("错误详情:", error?.message, error?.stack);
    return NextResponse.json(
      { ok: false, error: "服务器错误" },
      { status: 500 }
    );
  }
}
