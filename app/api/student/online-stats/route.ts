import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const me = await getCurrentUser();
    if (!me || me.role !== "student") {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const today = new Date(todayStr);

    // 本周起始（周一）
    const dayOfWeek = now.getDay() || 7; // 0=周日 → 7
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - (dayOfWeek - 1));

    // 本月起始
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // 并行查询
    const [todayStats, weekStats, monthStats, totalStats] = await Promise.all([
      // 今日
      prisma.onlineDailyStats.findUnique({
        where: { studentId_date: { studentId: me.id, date: today } },
        select: { totalSeconds: true },
      }),
      // 本周
      prisma.onlineDailyStats.aggregate({
        where: { studentId: me.id, date: { gte: weekStart } },
        _sum: { totalSeconds: true },
      }),
      // 本月
      prisma.onlineDailyStats.aggregate({
        where: { studentId: me.id, date: { gte: monthStart } },
        _sum: { totalSeconds: true },
      }),
      // 总计
      prisma.onlineDailyStats.aggregate({
        where: { studentId: me.id },
        _sum: { totalSeconds: true },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        todaySeconds: todayStats?.totalSeconds ?? 0,
        weekSeconds: weekStats._sum.totalSeconds ?? 0,
        monthSeconds: monthStats._sum.totalSeconds ?? 0,
        totalSeconds: totalStats._sum.totalSeconds ?? 0,
      },
    });
  } catch (error) {
    console.error("获取在线统计失败:", error);
    return NextResponse.json({ ok: false, error: "操作失败" }, { status: 500 });
  }
}
