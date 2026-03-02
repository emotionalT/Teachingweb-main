import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const now = new Date();

    // Today start (UTC)
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    // This week start (Monday)
    const weekStart = new Date(now);
    const dayOfWeek = weekStart.getDay();
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    weekStart.setDate(weekStart.getDate() - diff);
    weekStart.setHours(0, 0, 0, 0);

    const [todayTasks, weekAssignments, weekSubmissions, todayAI] =
      await Promise.all([
        // Tasks published today
        prisma.task.count({
          where: {
            status: "PUBLISHED",
            publishedAt: { gte: todayStart },
          },
        }),

        // Assignments this week
        prisma.assignment.count({
          where: { assignedAt: { gte: weekStart } },
        }),

        prisma.submission.groupBy({
          by: ["taskId", "userId"],
          where: {
            createdAt: { gte: weekStart },
            task: { publishedAt: { gte: weekStart } },
          },
        }),

        // AI interactions today
        prisma.aIDailyStats.aggregate({
          _sum: { usageCount: true },
          where: { date: { gte: todayStart } },
        }),
      ]);

    const submissionCount = weekSubmissions.length;
    const submissionRate =
      weekAssignments > 0
        ? Math.min(100, Math.round((submissionCount / weekAssignments) * 100))
        : 0;

    return NextResponse.json({
      ok: true,
      todayTasks,
      submissionRate,
      todayAIInteractions: todayAI._sum.usageCount ?? 0,
    });
  } catch {
    // Return fallback data on error to avoid breaking the login page
    return NextResponse.json({
      ok: true,
      todayTasks: 0,
      submissionRate: 0,
      todayAIInteractions: 0,
    });
  }
}
