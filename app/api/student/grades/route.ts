import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SUBJECTS } from "@/lib/subjects";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const subject = searchParams.get("subject");
    const days = parseInt(searchParams.get("days") || "30");

    if (!userId) {
      return NextResponse.json({ ok: false, error: "Missing userId" }, { status: 400 });
    }

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // ✅ 查询已评分的提交记录，并且只包含测验和考试类型的任务
    const submissions = await prisma.submission.findMany({
      where: {
        userId,
        status: "graded",
        score: { not: null },
        gradedAt: { gte: startDate },
        ...(subject && subject !== "全部"
          ? { task: { subject } }
          : {}),
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            type: true,
          },
        },
      },
      orderBy: {
        gradedAt: "asc",
      },
    });

    // ✅ 只保留测验和考试类型的提交
    const filteredSubmissions = submissions.filter(
      (sub) => sub.task.type === "测验" || sub.task.type === "考试"
    );

    // ✅ 转换为前端需要的格式，添加 id 字段
    const grades = filteredSubmissions.map((sub) => ({
      id: sub.id, // ✅ 添加 id
      date: sub.gradedAt ? new Date(sub.gradedAt).toISOString().split("T")[0] : "",
      gradedAt: sub.gradedAt ? new Date(sub.gradedAt).toISOString().split("T")[0] : "", // ✅ 同时保留 gradedAt
      grade: sub.score || 0,
      taskTitle: sub.task.title,
      taskId: sub.task.id, // ✅ 添加 taskId
      subject: sub.task.subject,
      taskType: sub.task.type,
      feedback: sub.feedback,
    }));

    // 计算统计信息
    const total = grades.length;
    const average = total > 0 
      ? Math.round(grades.reduce((sum, g) => sum + g.grade, 0) / total) 
      : 0;
    const highest = total > 0 
      ? Math.max(...grades.map((g) => g.grade)) 
      : 0;
    const lowest = total > 0 
      ? Math.min(...grades.map((g) => g.grade)) 
      : 0;

    // ✅ 使用完整的标准科目列表，确保所有科目都可选
    const subjects = [...SUBJECTS];

    return NextResponse.json({
      ok: true,
      grades,
      stats: {
        total,
        average,
        highest,
        lowest,
      },
      subjects,
    });
  } catch (error: any) {
    console.error("获取成绩失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}