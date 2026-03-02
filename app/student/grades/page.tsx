import { prisma } from "@/lib/prisma";
import { SUBJECTS } from "@/lib/subjects";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import GradesClient from "./GradesClient";

export default async function GradesPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  let grades: any[] = [];
  let stats = { total: 0, average: 0, highest: 0, lowest: 0 };
  let subjects: string[] = [];

  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    // 只查询 quiz 和 exam 类型的已评分提交
    const submissions = await prisma.submission.findMany({
      where: {
        userId: user.id,
        status: "graded",
        score: { not: null },
        gradedAt: { gte: startDate },
      },
      include: {
        task: {
          select: {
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

    // 过滤只保留 quiz 和 exam
    const filteredSubmissions = submissions.filter(
      (sub) => sub.task.type === "测验" || sub.task.type === "考试"
    );

    grades = filteredSubmissions.map((sub) => ({
      id: sub.id,
      date: sub.gradedAt ? new Date(sub.gradedAt).toISOString().split("T")[0] : "",
      gradedAt: sub.gradedAt ? new Date(sub.gradedAt).toISOString().split("T")[0] : "",
      grade: sub.score || 0,
      taskTitle: sub.task.title,
      subject: sub.task.subject,
      taskType: sub.task.type,
      feedback: sub.feedback,
    }));

    const total = grades.length;
    const average = total > 0 ? Math.round(grades.reduce((sum, g) => sum + g.grade, 0) / total) : 0;
    const highest = total > 0 ? Math.max(...grades.map((g) => g.grade)) : 0;
    const lowest = total > 0 ? Math.min(...grades.map((g) => g.grade)) : 0;

    stats = { total, average, highest, lowest };

    // 使用完整的标准科目列表，而不仅仅是从成绩中提取
    // 这样即使学生某些科目还没有成绩，也能在下拉列表中选择
    subjects = [...SUBJECTS];
  } catch (error) {
    console.error("获取成绩数据失败:", error);
  }

  return (
    <GradesClient
      initialGrades={grades}
      initialStats={stats}
      subjects={subjects}
      userId={user.id}
    />
  );
}
