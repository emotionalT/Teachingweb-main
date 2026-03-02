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

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
      include: {
        class: {
          include: {
            students: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!inClassTeacher?.class) {
      return NextResponse.json({ ok: false, needsClass: true });
    }

    const classData = inClassTeacher.class;
    const studentIds = classData.students.map(s => s.id);

    // 获取最近90天的已批改提交
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const gradedSubmissions = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
        status: "graded",
        score: { not: null },
        gradedAt: { gte: ninetyDaysAgo },
      },
      select: {
        id: true,
        userId: true,
        taskId: true,
        score: true,
        gradedAt: true,
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            maxScore: true,
            dueDate: true,
          },
        },
      },
      orderBy: { gradedAt: "asc" },
    });

    // 预先构建索引 Map，避免嵌套循环中重复 filter
    const submissionsBySubject = new Map<string, typeof gradedSubmissions>();
    const submissionsByStudent = new Map<string, typeof gradedSubmissions>();
    const submissionsByTask = new Map<string, typeof gradedSubmissions>();
    const studentMap = new Map(classData.students.map(s => [s.id, s]));

    for (const sub of gradedSubmissions) {
      const subject = sub.task.subject;
      if (!submissionsBySubject.has(subject)) submissionsBySubject.set(subject, []);
      submissionsBySubject.get(subject)!.push(sub);

      if (!submissionsByStudent.has(sub.userId)) submissionsByStudent.set(sub.userId, []);
      submissionsByStudent.get(sub.userId)!.push(sub);

      if (!submissionsByTask.has(sub.taskId)) submissionsByTask.set(sub.taskId, []);
      submissionsByTask.get(sub.taskId)!.push(sub);
    }

    // 获取所有涉及的学科
    const subjects = [...submissionsBySubject.keys()].sort();

    // 按学科统计
    const subjectStats = subjects.map(subject => {
      const subjectSubmissions = submissionsBySubject.get(subject) || [];
      const totalScore = subjectSubmissions.reduce((sum, s) => sum + (s.score || 0), 0);
      const totalMaxScore = subjectSubmissions.reduce((sum, s) => sum + s.task.maxScore, 0);
      const avgPercentage = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

      // 按周聚合趋势
      const weekMap = new Map<string, { total: number; maxTotal: number; count: number }>();
      subjectSubmissions.forEach(sub => {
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

      const trend = Array.from(weekMap.entries())
        .map(([date, data]) => ({
          date,
          avgScore: data.maxTotal > 0 ? Math.round((data.total / data.maxTotal) * 100) : 0,
          count: data.count,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      return {
        subject,
        totalSubmissions: subjectSubmissions.length,
        averageScore: subjectSubmissions.length > 0 ? Math.round(totalScore / subjectSubmissions.length * 10) / 10 : 0,
        averagePercentage: avgPercentage,
        trend,
      };
    });

    // 按学生统计
    const studentStats = classData.students.map(student => {
      const studentSubmissions = submissionsByStudent.get(student.id) || [];

      if (studentSubmissions.length === 0) {
        return {
          id: student.id,
          name: student.name || "",
          email: student.email,
          totalSubmissions: 0,
          averageScore: 0,
          averagePercentage: 0,
          subjectScores: [] as { subject: string; avgPercentage: number; count: number }[],
          trend: [] as { date: string; avgScore: number; count: number }[],
        };
      }

      const totalScore = studentSubmissions.reduce((sum, s) => sum + (s.score || 0), 0);
      const totalMaxScore = studentSubmissions.reduce((sum, s) => sum + s.task.maxScore, 0);
      const avgPercentage = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

      // 按学科统计该学生的成绩（用预构建的索引在学生提交中按学科分组）
      const studentSubsBySubject = new Map<string, typeof studentSubmissions>();
      for (const sub of studentSubmissions) {
        const subj = sub.task.subject;
        if (!studentSubsBySubject.has(subj)) studentSubsBySubject.set(subj, []);
        studentSubsBySubject.get(subj)!.push(sub);
      }

      const subjectScores: { subject: string; avgPercentage: number; count: number }[] = [];
      for (const [subject, subjectSubs] of studentSubsBySubject) {
        const subTotal = subjectSubs.reduce((sum, s) => sum + (s.score || 0), 0);
        const subMaxTotal = subjectSubs.reduce((sum, s) => sum + s.task.maxScore, 0);
        subjectScores.push({
          subject,
          avgPercentage: subMaxTotal > 0 ? Math.round((subTotal / subMaxTotal) * 100) : 0,
          count: subjectSubs.length,
        });
      }

      // 按周聚合该学生的趋势
      const weekMap = new Map<string, { total: number; maxTotal: number; count: number }>();
      studentSubmissions.forEach(sub => {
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

      const trend = Array.from(weekMap.entries())
        .map(([date, data]) => ({
          date,
          avgScore: data.maxTotal > 0 ? Math.round((data.total / data.maxTotal) * 100) : 0,
          count: data.count,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      return {
        id: student.id,
        name: student.name || "",
        email: student.email,
        totalSubmissions: studentSubmissions.length,
        averageScore: Math.round(totalScore / studentSubmissions.length * 10) / 10,
        averagePercentage: avgPercentage,
        subjectScores,
        trend,
      };
    });

    // 按平均成绩降序排序
    studentStats.sort((a, b) => b.averagePercentage - a.averagePercentage);

    // 获取所有任务的详细成绩（使用预构建的 submissionsByTask 和 studentMap）
    const taskDetails: {
      id: string;
      title: string;
      subject: string;
      maxScore: number;
      dueDate: string | null;
      submissions: {
        studentId: string;
        studentName: string;
        score: number;
        percentage: number;
        gradedAt: string;
      }[];
      averagePercentage: number;
    }[] = [];

    submissionsByTask.forEach((subs, taskId) => {
      const task = subs[0].task;
      const submissions = subs.map(sub => {
        const student = studentMap.get(sub.userId);
        return {
          studentId: sub.userId,
          studentName: student?.name || student?.email || "",
          score: sub.score || 0,
          percentage: Math.round(((sub.score || 0) / task.maxScore) * 100),
          gradedAt: sub.gradedAt?.toISOString() || "",
        };
      });

      const totalPercentage = submissions.reduce((sum, s) => sum + s.percentage, 0);

      taskDetails.push({
        id: taskId,
        title: task.title,
        subject: task.subject,
        maxScore: task.maxScore,
        dueDate: task.dueDate?.toISOString() || null,
        submissions,
        averagePercentage: submissions.length > 0 ? Math.round(totalPercentage / submissions.length) : 0,
      });
    });

    // 按日期降序排序
    taskDetails.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime();
    });

    // 班级整体统计
    const totalScore = gradedSubmissions.reduce((sum, s) => sum + (s.score || 0), 0);
    const totalMaxScore = gradedSubmissions.reduce((sum, s) => sum + s.task.maxScore, 0);
    const overallStats = {
      totalSubmissions: gradedSubmissions.length,
      totalStudents: classData.students.length,
      studentsWithGrades: new Set(gradedSubmissions.map(s => s.userId)).size,
      averagePercentage: totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0,
      subjectCount: subjects.length,
    };

    return NextResponse.json({
      ok: true,
      classInfo: {
        id: classData.id,
        name: classData.name,
      },
      subjects,
      overallStats,
      subjectStats,
      studentStats,
      taskDetails,
    });
  } catch (error) {
    console.error("Grade analysis error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
