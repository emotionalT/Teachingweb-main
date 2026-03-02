import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    // 获取随堂教师信息
    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
      include: {
        class: {
          include: {
            students: true,
          },
        },
      },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 如果还没有加入班级
    if (!inClassTeacher.classId || !inClassTeacher.class) {
      return NextResponse.json({ ok: false, needsClass: true });
    }

    const classData = inClassTeacher.class;
    const studentIds = classData.students.map(s => s.id);

    // 获取所有已发布的任务（分配给这个班级学生的）
    const assignments = await prisma.assignment.findMany({
      where: {
        studentId: { in: studentIds },
        task: {
          status: "PUBLISHED",
        },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            dueDate: true,
            maxScore: true,
          },
        },
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // 获取所有提交记录
    const submissions = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
      },
      select: {
        id: true,
        taskId: true,
        userId: true,
        status: true,
        score: true,
        createdAt: true,
        gradedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // 构建任务ID到提交的映射
    const submissionMap = new Map<string, typeof submissions>();
    submissions.forEach(sub => {
      const key = `${sub.taskId}-${sub.userId}`;
      if (!submissionMap.has(key)) {
        submissionMap.set(key, []);
      }
      submissionMap.get(key)!.push(sub);
    });

    // 获取唯一的任务列表
    const uniqueTasks = new Map<string, typeof assignments[0]["task"]>();
    assignments.forEach(a => {
      if (!uniqueTasks.has(a.task.id)) {
        uniqueTasks.set(a.task.id, a.task);
      }
    });

    // 为每个任务计算提交状态
    const tasksSummary = Array.from(uniqueTasks.values()).map(task => {
      const taskAssignments = assignments.filter(a => a.task.id === task.id);
      const totalStudents = taskAssignments.length;

      let submittedCount = 0;
      let gradedCount = 0;
      let totalScore = 0;
      let scoredCount = 0;

      taskAssignments.forEach(a => {
        const subs = submissionMap.get(`${task.id}-${a.student.id}`);
        if (subs && subs.length > 0) {
          submittedCount++;
          const latestSub = subs[0];
          if (latestSub.status === "graded") {
            gradedCount++;
            if (latestSub.score !== null) {
              totalScore += latestSub.score;
              scoredCount++;
            }
          }
        }
      });

      return {
        id: task.id,
        title: task.title,
        subject: task.subject,
        dueDate: task.dueDate?.toISOString() || null,
        maxScore: task.maxScore,
        totalStudents,
        submittedCount,
        notSubmittedCount: totalStudents - submittedCount,
        gradedCount,
        averageScore: scoredCount > 0 ? Math.round((totalScore / scoredCount) * 10) / 10 : null,
      };
    });

    // 按截止日期排序（今天的任务优先）
    tasksSummary.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    });

    // 为每个学生构建任务状态
    const studentsWithTasks = classData.students.map(student => {
      const studentAssignments = assignments.filter(a => a.student.id === student.id);

      const totalTasks = studentAssignments.length;
      let submittedTasks = 0;
      let gradedTasks = 0;
      let pendingTasks = 0;

      studentAssignments.forEach(a => {
        const subs = submissionMap.get(`${a.task.id}-${student.id}`);
        if (subs && subs.length > 0) {
          submittedTasks++;
          if (subs[0].status === "graded") {
            gradedTasks++;
          }
        } else {
          pendingTasks++;
        }
      });

      return {
        id: student.id,
        name: student.name,
        email: student.email,
        totalTasks,
        submittedTasks,
        gradedTasks,
        pendingTasks,
      };
    });

    // 获取成绩趋势（最近30天）
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentGradedSubmissions = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
        status: "graded",
        gradedAt: { gte: thirtyDaysAgo },
        score: { not: null },
      },
      select: {
        score: true,
        gradedAt: true,
        task: {
          select: { maxScore: true, subject: true },
        },
      },
      orderBy: { gradedAt: "asc" },
    });

    // 按学科和周聚合成绩
    const subjectWeekMap = new Map<string, Map<string, { total: number; count: number }>>();

    recentGradedSubmissions.forEach(sub => {
      if (sub.gradedAt && sub.score !== null) {
        const subject = sub.task.subject;
        const weekStart = new Date(sub.gradedAt);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        const weekKey = weekStart.toISOString().split("T")[0];

        const percentage = (sub.score / sub.task.maxScore) * 100;

        if (!subjectWeekMap.has(subject)) {
          subjectWeekMap.set(subject, new Map());
        }
        const weekMap = subjectWeekMap.get(subject)!;

        if (!weekMap.has(weekKey)) {
          weekMap.set(weekKey, { total: 0, count: 0 });
        }
        const week = weekMap.get(weekKey)!;
        week.total += percentage;
        week.count++;
      }
    });

    // 转换为按学科分组的数据结构
    const gradeTrendBySubject: { subject: string; data: { week: string; avgScore: number; count: number }[] }[] = [];

    subjectWeekMap.forEach((weekMap, subject) => {
      const data: { week: string; avgScore: number; count: number }[] = [];
      weekMap.forEach((value, week) => {
        data.push({
          week,
          avgScore: Math.round(value.total / value.count),
          count: value.count,
        });
      });
      // 按周排序
      data.sort((a, b) => a.week.localeCompare(b.week));
      gradeTrendBySubject.push({ subject, data });
    });

    // 按学科名排序
    gradeTrendBySubject.sort((a, b) => a.subject.localeCompare(b.subject));

    // 获取警报数(urgent级别的笔记)
    const alertCount = await prisma.teacherNote.count({
      where: {
        teacherId: inClassTeacher.id,
        severity: "urgent",
      },
    });

    // 计算去重后的提交数（按学生-任务唯一计数）
    const uniqueSubmissions = new Set<string>();
    submissions.forEach(sub => {
      uniqueSubmissions.add(`${sub.taskId}-${sub.userId}`);
    });

    // 今日截止任务数
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayDueTasks = tasksSummary.filter(task => {
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= today && dueDate < tomorrow;
    }).length;

    // 统计数据
    const stats = {
      totalStudents: classData.students.length,
      totalTasks: uniqueTasks.size,
      totalSubmissions: uniqueSubmissions.size,
      todayDueTasks,
      alertCount,
    };

    return NextResponse.json({
      ok: true,
      classInfo: {
        id: classData.id,
        name: classData.name,
        studentCount: classData.students.length,
      },
      stats,
      tasksSummary,
      studentsWithTasks,
      gradeTrendBySubject,
    });
  } catch (error) {
    console.error("In-class teacher dashboard error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
