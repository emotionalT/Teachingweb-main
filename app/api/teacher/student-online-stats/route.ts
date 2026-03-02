import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStudentOnlineStats, getClassOnlineStats, type StudentOnlineStats } from "@/lib/online-stats";

// GET /api/teacher/student-online-stats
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

    // 角色检查
    const roleSet = new Set<string>();
    if (me.activeRole) roleSet.add(me.activeRole);
    if (me.role) roleSet.add(me.role);
    me.roles
      ?.filter((r) => r.isActive)
      .forEach((r) => roleSet.add(r.role));

    if (!roleSet.has("task_teacher") && !roleSet.has("in_class_teacher")) {
      const userRoles = await prisma.userRole.findMany({
        where: { userId: me.id, isActive: true },
        select: { role: true },
      });
      userRoles.forEach((r) => roleSet.add(r.role));
    }

    const isTaskTeacher = roleSet.has("task_teacher");
    const isInClassTeacher = roleSet.has("in_class_teacher");

    if (!isTaskTeacher && !isInClassTeacher) {
      return NextResponse.json({ error: "权限不足" }, { status: 403 });
    }

    const getTaskTeacherClassIds = async (): Promise<string[]> => {
      if (!isTaskTeacher) return [];
      const classes = await prisma.class.findMany({
        where: {
          OR: [
            { teacherId: me.id },
            { taskTeachers: { some: { taskTeacher: { user: { id: me.id } } } } },
          ],
        },
        select: { id: true },
      });
      return classes.map((c) => c.id);
    };

    const getInClassTeacherClassIds = async (): Promise<string[]> => {
      if (!isInClassTeacher) return [];
      const teacherUser = await prisma.user.findUnique({
        where: { id: me.id },
        select: { inClassTeacher: { select: { classId: true } } },
      });
      const classId = teacherUser?.inClassTeacher?.classId;
      return classId ? [classId] : [];
    };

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
        return NextResponse.json({ error: "学生不存在" }, { status: 404 });
      }

      let hasAccess = false;
      if (isTaskTeacher) {
        const ids = await getTaskTeacherClassIds();
        hasAccess = ids.includes(studentUser.studentClassId);
      }
      if (!hasAccess && isInClassTeacher) {
        const ids = await getInClassTeacherClassIds();
        hasAccess = ids.includes(studentUser.studentClassId);
      }
      if (!hasAccess) {
        return NextResponse.json({ error: "无权访问该学生" }, { status: 403 });
      }

      const stats = await getStudentOnlineStats(studentUser.id, startDate, endDate);
      const totalSeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
      const recentDays = stats.length;

      return NextResponse.json({
        studentId: studentUser.id,
        studentName: studentUser.name || "未命名",
        period: {
          startDate: startDate.toISOString().split("T")[0],
          endDate: endDate.toISOString().split("T")[0],
        },
        summary: {
          totalSeconds,
          recentDays,
          averageSecondsPerDay: recentDays > 0 ? Math.round(totalSeconds / recentDays) : 0,
        },
        dailyStats: stats,
      });
    }

    // 查询所有班级
    const allClassIds = new Set<string>([
      ...(await getTaskTeacherClassIds()),
      ...(await getInClassTeacherClassIds()),
    ]);

    if (allClassIds.size === 0) {
      return NextResponse.json({ classStats: [] });
    }

    const classStats: Array<{
      classId: string;
      className: string;
      studentCount: number;
      students: StudentOnlineStats[];
    }> = [];

    for (const classId of allClassIds) {
      const stats = await getClassOnlineStats(classId, startDate, endDate);
      const classInfo = await prisma.class.findUnique({
        where: { id: classId },
        select: { name: true },
      });

      classStats.push({
        classId,
        className: classInfo?.name || "未命名班级",
        studentCount: stats.length,
        students: stats,
      });
    }

    return NextResponse.json({
      period: {
        startDate: startDate.toISOString().split("T")[0],
        endDate: endDate.toISOString().split("T")[0],
      },
      classStats,
    });
  } catch (error: unknown) {
    console.error("获取在线统计失败:", error);
    const details = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: "获取统计失败", details }, { status: 500 });
  }
}
