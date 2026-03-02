import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStudentAIStats, getClassAIStats, type StudentAIStats } from "@/lib/ai-stats";

/**
 * GET /api/in-class-teacher/student-ai-stats
 * 只返回当前随堂教师所在班级的 AI 使用统计，不混入任务教师的班级数据。
 */
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    const studentId = url.searchParams.get("studentId");
    const startDateStr = url.searchParams.get("startDate");
    const endDateStr = url.searchParams.get("endDate");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);

    if (startDateStr) {
      const parsed = new Date(startDateStr);
      if (!Number.isNaN(parsed.getTime())) {
        parsed.setHours(0, 0, 0, 0);
        startDate.setTime(parsed.getTime());
      }
    }

    if (endDateStr) {
      const parsed = new Date(endDateStr);
      if (!Number.isNaN(parsed.getTime())) {
        parsed.setHours(23, 59, 59, 999);
        endDate.setTime(parsed.getTime());
      }
    }

    // 只检查 in_class_teacher 角色
    const roleSet = new Set<string>();
    if (me.activeRole) roleSet.add(me.activeRole);
    if (me.role) roleSet.add(me.role);
    me.roles?.filter((r) => r.isActive).forEach((r) => roleSet.add(r.role));

    if (!roleSet.has("in_class_teacher")) {
      const userRoles = await prisma.userRole.findMany({
        where: { userId: me.id, isActive: true },
        select: { role: true },
      });
      userRoles.forEach((r) => roleSet.add(r.role));
    }

    if (!roleSet.has("in_class_teacher")) {
      return NextResponse.json(
        { error: "Only in-class teachers can access this endpoint" },
        { status: 403 },
      );
    }

    // 只取随堂教师绑定的班级
    const teacherUser = await prisma.user.findUnique({
      where: { id: me.id },
      select: { inClassTeacher: { select: { classId: true } } },
    });

    const classId = teacherUser?.inClassTeacher?.classId;

    if (!classId) {
      return NextResponse.json({
        message: "您尚未加入任何班级",
        classStats: [],
      });
    }

    // 查询单个学生
    if (studentId) {
      const studentUser = await prisma.user.findUnique({
        where: { id: studentId },
        select: {
          id: true,
          name: true,
          studentClassId: true,
          roles: { where: { role: "student", isActive: true }, select: { id: true }, take: 1 },
        },
      });

      if (!studentUser || studentUser.roles.length === 0 || !studentUser.studentClassId) {
        return NextResponse.json({ error: "Student not found or not in class" }, { status: 404 });
      }

      if (studentUser.studentClassId !== classId) {
        return NextResponse.json({ error: "Forbidden to access this student" }, { status: 403 });
      }

      const stats = await getStudentAIStats(studentUser.id, startDate, endDate);
      const totalUsageCount = stats.reduce((sum, s) => sum + s.usageCount, 0);
      const totalSeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
      const recentDays = stats.length;

      return NextResponse.json({
        studentId: studentUser.id,
        studentName: studentUser.name || "Unnamed",
        period: {
          startDate: startDate.toISOString().split("T")[0],
          endDate: endDate.toISOString().split("T")[0],
        },
        summary: {
          totalUsageCount,
          totalSeconds,
          recentDays,
          averageSecondsPerDay: recentDays > 0 ? Math.round(totalSeconds / recentDays) : 0,
        },
        dailyStats: stats,
      });
    }

    // 查询班级汇总
    const stats = await getClassAIStats(classId, startDate, endDate);
    const classInfo = await prisma.class.findUnique({
      where: { id: classId },
      select: { name: true },
    });

    return NextResponse.json({
      period: {
        startDate: startDate.toISOString().split("T")[0],
        endDate: endDate.toISOString().split("T")[0],
      },
      classStats: [
        {
          classId,
          className: classInfo?.name || "Unnamed class",
          studentCount: stats.length,
          students: stats,
        },
      ],
    });
  } catch (error: unknown) {
    console.error("Failed to fetch AI stats:", error);
    const details = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "Failed to fetch stats", details }, { status: 500 });
  }
}
