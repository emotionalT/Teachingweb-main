import { prisma } from "@/lib/prisma";

export interface OnlineDailyStat {
  studentId: string;
  date: string;
  totalSeconds: number;
}

export interface StudentOnlineStats {
  studentId: string;
  studentName: string;
  totalSeconds: number;
  recentDays: number;
  averageSecondsPerDay: number;
  stats: OnlineDailyStat[];
}

export async function getStudentOnlineStats(
  studentId: string,
  startDate: Date,
  endDate: Date
): Promise<OnlineDailyStat[]> {
  const stats = await prisma.onlineDailyStats.findMany({
    where: {
      studentId,
      date: { gte: startDate, lte: endDate },
    },
    orderBy: { date: "asc" },
  });

  return stats.map((s) => ({
    studentId: s.studentId,
    date: s.date.toISOString().split("T")[0],
    totalSeconds: s.totalSeconds,
  }));
}

export async function getClassOnlineStats(
  classId: string,
  startDate: Date,
  endDate: Date
): Promise<StudentOnlineStats[]> {
  const students = await prisma.user.findMany({
    where: {
      studentClassId: classId,
      roles: { some: { role: "student", isActive: true } },
    },
    select: { id: true, name: true },
  });

  const results: StudentOnlineStats[] = [];

  for (const student of students) {
    const stats = await getStudentOnlineStats(student.id, startDate, endDate);
    const totalSeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
    const recentDays = stats.length;

    results.push({
      studentId: student.id,
      studentName: student.name || "未命名",
      totalSeconds,
      recentDays,
      averageSecondsPerDay: recentDays > 0 ? Math.round(totalSeconds / recentDays) : 0,
      stats,
    });
  }

  return results.sort((a, b) => b.totalSeconds - a.totalSeconds);
}
