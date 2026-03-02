import { prisma } from "@/lib/prisma";

function getAIDailyStatsDelegate() {
  const p = prisma as any;
  return p.aIDailyStats ?? p.aiDailyStats ?? null;
}

export interface AIUsageStats {
  studentId: string;
  date: string;
  usageCount: number;
  totalSeconds: number;
  chatSeconds: number;
  flashcardSeconds: number;
  gradingSeconds: number;
}

export interface StudentAIStats {
  studentId: string;
  studentName: string;
  totalUsageCount: number;
  totalSeconds: number;
  recentDays: number;
  averageSecondsPerDay: number;
  stats: AIUsageStats[];
}

// Get daily AI usage stats for one student (studentId is User.id)
export async function getStudentAIStats(
  studentId: string,
  startDate: Date,
  endDate: Date
): Promise<AIUsageStats[]> {
  const dailyStatsDelegate = getAIDailyStatsDelegate();
  if (!dailyStatsDelegate) {
    return [];
  }

  const stats = await dailyStatsDelegate.findMany({
    where: {
      studentId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      date: "asc",
    },
  });

  return stats.map((stat: any) => ({
    studentId: stat.studentId,
    date: stat.date.toISOString().split("T")[0],
    usageCount: stat.usageCount,
    totalSeconds: stat.totalSeconds,
    chatSeconds: stat.chatSeconds,
    flashcardSeconds: stat.flashcardSeconds,
    gradingSeconds: stat.gradingSeconds,
  }));
}

// Get aggregated AI usage stats for all students in a class
export async function getClassAIStats(
  classId: string,
  startDate: Date,
  endDate: Date
): Promise<StudentAIStats[]> {
  const students = await prisma.user.findMany({
    where: {
      studentClassId: classId,
      roles: {
        some: {
          role: "student",
          isActive: true,
        },
      },
    },
    select: {
      id: true,
      name: true,
    },
  });

  const results: StudentAIStats[] = [];

  for (const student of students) {
    const stats = await getStudentAIStats(student.id, startDate, endDate);
    const totalUsageCount = stats.reduce((sum, s) => sum + s.usageCount, 0);
    const totalSeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
    const recentDays = stats.length;
    const averageSecondsPerDay =
      recentDays > 0 ? Math.round(totalSeconds / recentDays) : 0;

    results.push({
      studentId: student.id,
      studentName: student.name || "Unnamed",
      totalUsageCount,
      totalSeconds,
      recentDays,
      averageSecondsPerDay,
      stats,
    });
  }

  return results.sort((a, b) => b.totalSeconds - a.totalSeconds);
}

// Upsert one student's AI usage for one day
export async function updateAIUsageStats(
  studentId: string,
  usageDate: Date,
  durationSeconds: number,
  usageType: "chat" | "flashcard" | "grading" = "chat"
) {
  const dateStr = usageDate.toISOString().split("T")[0];
  const dailyStatsDelegate = getAIDailyStatsDelegate();
  if (!dailyStatsDelegate) {
    return null;
  }

  return await dailyStatsDelegate.upsert({
    where: {
      studentId_date: {
        studentId,
        date: new Date(dateStr),
      },
    },
    create: {
      studentId,
      date: new Date(dateStr),
      usageCount: 1,
      totalSeconds: durationSeconds,
      chatSeconds: usageType === "chat" ? durationSeconds : 0,
      flashcardSeconds: usageType === "flashcard" ? durationSeconds : 0,
      gradingSeconds: usageType === "grading" ? durationSeconds : 0,
    },
    update: {
      usageCount: { increment: 1 },
      totalSeconds: { increment: durationSeconds },
      chatSeconds:
        usageType === "chat" ? { increment: durationSeconds } : undefined,
      flashcardSeconds:
        usageType === "flashcard" ? { increment: durationSeconds } : undefined,
      gradingSeconds:
        usageType === "grading" ? { increment: durationSeconds } : undefined,
    },
  });
}

export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${Math.round(seconds / 3600)}h`;
}
