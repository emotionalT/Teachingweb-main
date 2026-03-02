import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ScopeSnapshotStatus } from "@prisma/client";

// GET - 导出班级自学进度为 CSV
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 权限检查
    if (me.activeRole !== "task_teacher" && me.activeRole !== "in_class_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const url = new URL(req.url);
    const format = url.searchParams.get("format") || "csv";
    const detailed = url.searchParams.get("detailed") === "true";

    // 获取班级
    const classData = await prisma.class.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        learningMode: true,
        teacherId: true,
        taskTeachers: {
          select: { taskTeacherId: true }
        },
        inClassTeachers: {
          select: { id: true }
        },
        students: {
          select: {
            id: true,
            name: true,
            email: true
          },
          orderBy: { name: "asc" }
        }
      }
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "班级不存在" }, { status: 404 });
    }

    // 检查权限
    const isOwner = classData.teacherId === me.id;
    const isTaskTeacher = me.taskTeacher && classData.taskTeachers.some(
      t => t.taskTeacherId === me.taskTeacher!.id
    );
    const isInClassTeacher = me.inClassTeacher && classData.inClassTeachers.some(
      t => t.id === me.inClassTeacher!.id
    );
    const isAdmin = me.activeRole === "admin";

    if (!isOwner && !isTaskTeacher && !isInClassTeacher && !isAdmin) {
      return NextResponse.json({ ok: false, error: "无权访问此班级" }, { status: 403 });
    }

    // 获取当前激活的快照
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: id,
        status: ScopeSnapshotStatus.ACTIVE
      },
      include: {
        items: {
          include: {
            section: {
              select: {
                id: true,
                name: true,
                module: {
                  select: {
                    name: true,
                    course: {
                      select: { name: true }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json({ ok: false, error: "尚未配置可学习范围" }, { status: 400 });
    }

    const sections = activeSnapshot.items.map(item => ({
      id: item.section.id,
      name: item.section.name,
      moduleName: item.section.module.name,
      courseName: item.section.module.course.name
    }));

    const sectionIds = sections.map(s => s.id);
    const studentIds = classData.students.map(s => s.id);

    // 获取所有学习进度
    const summaries = await prisma.learningSummary.findMany({
      where: {
        classId: id,
        studentId: { in: studentIds },
        sectionId: { in: sectionIds }
      }
    });

    // 构建进度 Map
    const progressMap = new Map<string, Map<string, typeof summaries[0]>>();
    for (const summary of summaries) {
      if (!progressMap.has(summary.studentId)) {
        progressMap.set(summary.studentId, new Map());
      }
      progressMap.get(summary.studentId)!.set(summary.sectionId, summary);
    }

    // 格式化时间
    function formatTime(seconds: number): string {
      if (seconds < 60) return `${seconds}秒`;
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes}分钟`;
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      return `${hours}小时${remainingMinutes}分钟`;
    }

    function formatDate(date: Date | null): string {
      if (!date) return "-";
      return date.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
    }

    if (format === "csv") {
      let csv = "";

      if (detailed) {
        // 详细导出：每个学生每个章节一行
        csv = "学生姓名,学生邮箱,课程,模块,章节,学习时长,覆盖率,阅读完成,练习完成,章节完成,完成时间,最后活动\n";

        for (const student of classData.students) {
          const studentProgress = progressMap.get(student.id) || new Map();

          for (const section of sections) {
            const progress = studentProgress.get(section.id);
            const coverageBuckets = (progress?.coverageBuckets as number[]) || [];
            const coverageRate = (coverageBuckets.length / 10 * 100).toFixed(0) + "%";

            csv += [
              `"${student.name || "未命名"}"`,
              `"${student.email}"`,
              `"${section.courseName}"`,
              `"${section.moduleName}"`,
              `"${section.name}"`,
              `"${formatTime(progress?.totalActiveSeconds || 0)}"`,
              `"${coverageRate}"`,
              progress?.readingCompleted ? "是" : "否",
              progress?.practiceCompleted ? "是" : "否",
              progress?.sectionCompleted ? "是" : "否",
              `"${formatDate(progress?.sectionCompletedAt || null)}"`,
              `"${formatDate(progress?.lastHeartbeatAt || null)}"`
            ].join(",") + "\n";
          }
        }
      } else {
        // 汇总导出：每个学生一行
        csv = "学生姓名,学生邮箱,总章节数,已开始,已完成,完成率,总学习时长,最后活动\n";

        for (const student of classData.students) {
          const studentProgress = progressMap.get(student.id) || new Map();
          const studentSummaries = Array.from(studentProgress.values());

          const completedSections = studentSummaries.filter(s => s.sectionCompleted).length;
          const startedSections = studentSummaries.filter(s => s.totalActiveSeconds > 0).length;
          const totalActiveSeconds = studentSummaries.reduce((sum, s) => sum + s.totalActiveSeconds, 0);
          const completionRate = sections.length > 0
            ? (completedSections / sections.length * 100).toFixed(1) + "%"
            : "0%";

          const lastActivity = studentSummaries
            .filter(s => s.lastHeartbeatAt)
            .sort((a, b) => (b.lastHeartbeatAt?.getTime() || 0) - (a.lastHeartbeatAt?.getTime() || 0))[0];

          csv += [
            `"${student.name || "未命名"}"`,
            `"${student.email}"`,
            sections.length,
            startedSections,
            completedSections,
            `"${completionRate}"`,
            `"${formatTime(totalActiveSeconds)}"`,
            `"${formatDate(lastActivity?.lastHeartbeatAt || null)}"`
          ].join(",") + "\n";
        }
      }

      // 添加 BOM 以支持 Excel 正确识别 UTF-8
      const bom = "\ufeff";
      const csvWithBom = bom + csv;

      const filename = detailed
        ? `${classData.name}_自学进度详情_${new Date().toISOString().split("T")[0]}.csv`
        : `${classData.name}_自学进度汇总_${new Date().toISOString().split("T")[0]}.csv`;

      return new NextResponse(csvWithBom, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`
        }
      });
    }

    // JSON format
    const exportData = {
      exportedAt: new Date().toISOString(),
      class: {
        id: classData.id,
        name: classData.name
      },
      sections: sections.map(s => ({
        id: s.id,
        name: s.name,
        course: s.courseName,
        module: s.moduleName
      })),
      students: classData.students.map(student => {
        const studentProgress = progressMap.get(student.id) || new Map();
        const studentSummaries = Array.from(studentProgress.values());

        return {
          id: student.id,
          name: student.name,
          email: student.email,
          summary: {
            totalSections: sections.length,
            startedSections: studentSummaries.filter(s => s.totalActiveSeconds > 0).length,
            completedSections: studentSummaries.filter(s => s.sectionCompleted).length,
            totalActiveSeconds: studentSummaries.reduce((sum, s) => sum + s.totalActiveSeconds, 0)
          },
          sections: detailed
            ? sections.map(section => {
                const progress = studentProgress.get(section.id);
                return {
                  sectionId: section.id,
                  totalActiveSeconds: progress?.totalActiveSeconds || 0,
                  coverageBuckets: (progress?.coverageBuckets as number[]) || [],
                  readingCompleted: progress?.readingCompleted || false,
                  practiceCompleted: progress?.practiceCompleted || false,
                  sectionCompleted: progress?.sectionCompleted || false,
                  completedAt: progress?.sectionCompletedAt || null,
                  lastActivity: progress?.lastHeartbeatAt || null
                };
              })
            : undefined
        };
      })
    };

    return NextResponse.json({
      ok: true,
      data: exportData
    });
  } catch (error: any) {
    console.error("导出进度数据失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
