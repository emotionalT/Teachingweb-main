import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ childId: string }> }
) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "Not logged in" }, { status: 401 });
  }

  const { childId } = await params;

  try {
    const user = await prisma.user.findUnique({
      where: { id: me.id },
      include: {
        roles: true,
        parent: {
          include: {
            children: true,
          },
        },
      },
    });

    if (!user || me.activeRole !== "parent" || !user.parent) {
      return NextResponse.json({ ok: false, error: "Not a parent" }, { status: 403 });
    }

    const hasAccess = user.parent.children.some((pc) => pc.childId === childId);
    if (!hasAccess) {
      return NextResponse.json({ ok: false, error: "Access denied" }, { status: 403 });
    }

    const assignments = await prisma.assignment.findMany({
      where: { studentId: childId },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            maxScore: true,
          },
        },
      },
    });

    const submissions = await prisma.submission.findMany({
      where: {
        userId: childId,
        status: "graded",
        score: { not: null },
        task: { type: { in: ["测验", "考试"] } },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            maxScore: true,
          },
        },
      },
      orderBy: { gradedAt: "desc" },
      take: 10,
    });

    const totalTasks = assignments.length;
    const completedTasks = submissions.length;

    let averageScore = 0;
    if (submissions.length > 0) {
      const totalPercentage = submissions.reduce((sum, sub) => {
        const percentage = ((sub.score || 0) / sub.task.maxScore) * 100;
        return sum + percentage;
      }, 0);
      averageScore = totalPercentage / submissions.length;
    }

    const recentGrades = submissions.slice(0, 5).map((sub) => ({
      taskTitle: sub.task.title,
      score: sub.score || 0,
      maxScore: sub.task.maxScore,
      gradedAt: sub.gradedAt?.toISOString() || sub.updatedAt.toISOString(),
    }));

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const allGradedSubmissions = await prisma.submission.findMany({
      where: {
        userId: childId,
        status: "graded",
        score: { not: null },
        gradedAt: { gte: ninetyDaysAgo },
        task: { type: { in: ["测验", "考试"] } },
      },
      include: {
        task: {
          select: {
            subject: true,
            maxScore: true,
          },
        },
      },
      orderBy: { gradedAt: "asc" },
    });

    const weekMap = new Map<string, { total: number; maxTotal: number; count: number }>();
    allGradedSubmissions.forEach((sub) => {
      if (sub.gradedAt) {
        const weekStart = new Date(sub.gradedAt);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        const weekKey = weekStart.toISOString().split("T")[0];

        if (!weekMap.has(weekKey)) {
          weekMap.set(weekKey, { total: 0, maxTotal: 0, count: 0 });
        }
        const week = weekMap.get(weekKey)!;
        week.total += sub.score || 0;
        week.maxTotal += sub.task.maxScore;
        week.count++;
      }
    });

    const gradeTrend = Array.from(weekMap.entries())
      .map(([week, data]) => ({
        week,
        avgScore: data.maxTotal > 0 ? Math.round((data.total / data.maxTotal) * 100) : 0,
        count: data.count,
      }))
      .sort((a, b) => a.week.localeCompare(b.week));

    const subjectWeekMap = new Map<string, Map<string, { total: number; maxTotal: number; count: number }>>();
    allGradedSubmissions.forEach((sub) => {
      if (sub.gradedAt) {
        const subject = sub.task.subject || "其他";
        const weekStart = new Date(sub.gradedAt);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        const weekKey = weekStart.toISOString().split("T")[0];

        if (!subjectWeekMap.has(subject)) {
          subjectWeekMap.set(subject, new Map());
        }
        const subjectMap = subjectWeekMap.get(subject)!;
        if (!subjectMap.has(weekKey)) {
          subjectMap.set(weekKey, { total: 0, maxTotal: 0, count: 0 });
        }
        const week = subjectMap.get(weekKey)!;
        week.total += sub.score || 0;
        week.maxTotal += sub.task.maxScore;
        week.count++;
      }
    });

    const subjectTrends: { [subject: string]: { week: string; avgScore: number; count: number }[] } = {};
    subjectWeekMap.forEach((weekData, subject) => {
      subjectTrends[subject] = Array.from(weekData.entries())
        .map(([week, data]) => ({
          week,
          avgScore: data.maxTotal > 0 ? Math.round((data.total / data.maxTotal) * 100) : 0,
          count: data.count,
        }))
        .sort((a, b) => a.week.localeCompare(b.week));
    });

    const subjectMap = new Map<string, { total: number; maxTotal: number; count: number }>();
    allGradedSubmissions.forEach((sub) => {
      const subject = sub.task.subject || "其他";
      if (!subjectMap.has(subject)) {
        subjectMap.set(subject, { total: 0, maxTotal: 0, count: 0 });
      }
      const stat = subjectMap.get(subject)!;
      stat.total += sub.score || 0;
      stat.maxTotal += sub.task.maxScore;
      stat.count++;
    });

    const subjectStats = Array.from(subjectMap.entries()).map(([subject, data]) => ({
      subject,
      avgScore: data.maxTotal > 0 ? Math.round((data.total / data.maxTotal) * 100) : 0,
      count: data.count,
    }));

    const childUser = await prisma.user.findUnique({
      where: { id: childId },
      select: { lastAiUsedAt: true },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const aiUsedToday = childUser?.lastAiUsedAt
      ? new Date(childUser.lastAiUsedAt) >= today
      : false;

    return NextResponse.json({
      ok: true,
      stats: {
        totalTasks,
        completedTasks,
        averageScore,
        recentGrades,
        aiUsedToday,
        lastAiUsedAt: childUser?.lastAiUsedAt?.toISOString() || null,
        gradeTrend,
        subjectStats,
        subjectTrends,
      },
    });
  } catch (error: any) {
    console.error("Failed to fetch child stats:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to fetch stats",
        details: error?.message || String(error)
      },
      { status: 500 }
    );
  }
}
