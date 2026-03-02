import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ScopeSnapshotStatus } from "@prisma/client";

// GET - 获取学生详细学习进度
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; studentId: string }> }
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

    const { id, studentId } = await params;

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

    // 检查学生是否在班级中
    const student = await prisma.user.findFirst({
      where: {
        id: studentId,
        studentClassId: id
      },
      select: {
        id: true,
        name: true,
        email: true
      }
    });

    if (!student) {
      return NextResponse.json({ ok: false, error: "学生不在此班级中" }, { status: 404 });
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
              include: {
                module: {
                  include: {
                    course: {
                      select: {
                        id: true,
                        name: true,
                        subject: true
                      }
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
      return NextResponse.json({
        ok: true,
        class: {
          id: classData.id,
          name: classData.name
        },
        student,
        snapshot: null,
        sections: [],
        message: "尚未配置可学习范围"
      });
    }

    const sectionIds = activeSnapshot.items.map(item => item.sectionId);

    // 获取学生的所有学习进度
    const summaries = await prisma.learningSummary.findMany({
      where: {
        classId: id,
        studentId,
        sectionId: { in: sectionIds }
      }
    });

    const summaryMap = new Map(summaries.map(s => [s.sectionId, s]));

    // 获取所有练习会话
    const practiceSessions = await prisma.practiceSession.findMany({
      where: {
        studentId,
        sectionId: { in: sectionIds },
        status: "completed"
      },
      select: {
        id: true,
        sectionId: true,
        setId: true,
        totalQuestions: true,
        correct: true,
        completedAt: true,
        set: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: { completedAt: "desc" }
    });

    // 按 sectionId 分组，每个题目集只保留最新一次提交
    const practiceSessionsMap = new Map<string, typeof practiceSessions>();
    const seenSetIds = new Map<string, Set<string>>(); // sectionId -> Set of setId already added

    for (const session of practiceSessions) {
      if (!session.sectionId) continue;

      // 初始化
      if (!practiceSessionsMap.has(session.sectionId)) {
        practiceSessionsMap.set(session.sectionId, []);
        seenSetIds.set(session.sectionId, new Set());
      }

      // 如果这个题目集还没有添加过，就添加（因为已按时间倒序，第一个就是最新的）
      const sectionSeenSets = seenSetIds.get(session.sectionId)!;
      if (session.setId && !sectionSeenSets.has(session.setId)) {
        sectionSeenSets.add(session.setId);
        practiceSessionsMap.get(session.sectionId)!.push(session);
      }
    }

    // 按课程和模块组织
    const sections = activeSnapshot.items.map(item => {
      const summary = summaryMap.get(item.sectionId);
      const coverageBuckets = summary?.coverageBuckets as number[] || [];
      const sectionPracticeSessions = practiceSessionsMap.get(item.sectionId) || [];

      return {
        id: item.section.id,
        name: item.section.name,
        description: item.section.description,
        module: {
          id: item.section.module.id,
          name: item.section.module.name
        },
        course: {
          id: item.section.module.course.id,
          name: item.section.module.course.name,
          subject: item.section.module.course.subject
        },
        progress: summary ? {
          totalActiveSeconds: summary.totalActiveSeconds,
          totalActiveMinutes: Math.floor(summary.totalActiveSeconds / 60),
          coverageBuckets,
          coverageRate: coverageBuckets.length / 10,
          readingCompleted: summary.readingCompleted,
          readingCompletedAt: summary.readingCompletedAt,
          practiceCompleted: summary.practiceCompleted,
          practiceCompletedAt: summary.practiceCompletedAt,
          practiceAttemptCount: summary.practiceAttemptCount,
          lastPracticeCorrectRate: summary.lastPracticeCorrectRate,
          sectionCompleted: summary.sectionCompleted,
          sectionCompletedAt: summary.sectionCompletedAt,
          lastActivity: summary.lastHeartbeatAt
        } : {
          totalActiveSeconds: 0,
          totalActiveMinutes: 0,
          coverageBuckets: [],
          coverageRate: 0,
          readingCompleted: false,
          readingCompletedAt: null,
          practiceCompleted: false,
          practiceCompletedAt: null,
          practiceAttemptCount: 0,
          lastPracticeCorrectRate: null,
          sectionCompleted: false,
          sectionCompletedAt: null,
          lastActivity: null
        },
        practiceSessions: sectionPracticeSessions.map(s => ({
          id: s.id,
          questionSetName: s.set?.name || "自定义练习",
          totalQuestions: s.totalQuestions,
          correct: s.correct,
          correctRate: s.totalQuestions > 0 ? s.correct / s.totalQuestions : 0,
          completedAt: s.completedAt
        }))
      };
    });

    // 按课程分组
    const courseMap = new Map<string, {
      id: string;
      name: string;
      subject: string | null;
      modules: Map<string, {
        id: string;
        name: string;
        sections: typeof sections;
      }>;
    }>();

    for (const section of sections) {
      if (!courseMap.has(section.course.id)) {
        courseMap.set(section.course.id, {
          ...section.course,
          modules: new Map()
        });
      }
      const course = courseMap.get(section.course.id)!;

      if (!course.modules.has(section.module.id)) {
        course.modules.set(section.module.id, {
          ...section.module,
          sections: []
        });
      }
      course.modules.get(section.module.id)!.sections.push(section);
    }

    const courses = Array.from(courseMap.values()).map(course => ({
      id: course.id,
      name: course.name,
      subject: course.subject,
      modules: Array.from(course.modules.values())
    }));

    // 整体统计
    const totalSections = sections.length;
    const completedSections = sections.filter(s => s.progress.sectionCompleted).length;
    const startedSections = sections.filter(s => s.progress.totalActiveSeconds > 0).length;
    const totalActiveSeconds = sections.reduce((sum, s) => sum + s.progress.totalActiveSeconds, 0);

    return NextResponse.json({
      ok: true,
      class: {
        id: classData.id,
        name: classData.name,
        learningMode: classData.learningMode
      },
      student,
      snapshot: {
        id: activeSnapshot.id,
        effectiveAt: activeSnapshot.effectiveAt
      },
      stats: {
        totalSections,
        startedSections,
        completedSections,
        completionRate: totalSections > 0 ? completedSections / totalSections : 0,
        totalActiveSeconds,
        totalActiveMinutes: Math.floor(totalActiveSeconds / 60)
      },
      courses
    });
  } catch (error: any) {
    console.error("获取学生进度详情失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
