import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus } from "@prisma/client";

// GET - 获取学生整体学习进度
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    // 获取学生的自学班级
    const studentClass = await prisma.class.findFirst({
      where: {
        students: {
          some: { id: me.id }
        },
        learningMode: LearningMode.SELF_STUDY
      },
      select: {
        id: true,
        name: true
      }
    });

    if (!studentClass) {
      return NextResponse.json({
        ok: true,
        progress: null,
        message: "您的班级未开启自学模式"
      });
    }

    // 获取当前激活的快照
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: studentClass.id,
        status: ScopeSnapshotStatus.ACTIVE
      },
      include: {
        items: {
          select: { sectionId: true }
        }
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json({
        ok: true,
        progress: null,
        message: "教师尚未配置可学习内容"
      });
    }

    const sectionIds = activeSnapshot.items.map(item => item.sectionId);

    // 获取所有学习进度
    const summaries = await prisma.learningSummary.findMany({
      where: {
        studentId: me.id,
        classId: studentClass.id,
        sectionId: { in: sectionIds }
      },
      include: {
        section: {
          select: {
            id: true,
            name: true,
            module: {
              select: {
                id: true,
                name: true,
                course: {
                  select: {
                    id: true,
                    name: true
                  }
                }
              }
            }
          }
        }
      }
    });

    // 计算统计数据
    const totalSections = sectionIds.length;
    const startedSections = summaries.filter(s => s.totalActiveSeconds > 0).length;
    const readingCompletedCount = summaries.filter(s => s.readingCompleted).length;
    const practiceCompletedCount = summaries.filter(s => s.practiceCompleted).length;
    const sectionCompletedCount = summaries.filter(s => s.sectionCompleted).length;
    const totalActiveSeconds = summaries.reduce((sum, s) => sum + s.totalActiveSeconds, 0);

    // 最近学习的 Section
    const recentSummaries = summaries
      .filter(s => s.lastHeartbeatAt)
      .sort((a, b) => (b.lastHeartbeatAt?.getTime() || 0) - (a.lastHeartbeatAt?.getTime() || 0))
      .slice(0, 5);

    // 进行中但未完成的 Section
    const inProgressSections = summaries
      .filter(s => s.totalActiveSeconds > 0 && !s.sectionCompleted)
      .map(s => ({
        id: s.section.id,
        name: s.section.name,
        moduleName: s.section.module.name,
        courseName: s.section.module.course.name,
        readingCompleted: s.readingCompleted,
        practiceCompleted: s.practiceCompleted,
        coverageRate: (s.coverageBuckets as number[]).length / 10,
        totalActiveSeconds: s.totalActiveSeconds
      }));

    return NextResponse.json({
      ok: true,
      class: {
        id: studentClass.id,
        name: studentClass.name
      },
      progress: {
        totalSections,
        startedSections,
        readingCompletedCount,
        practiceCompletedCount,
        sectionCompletedCount,
        completionRate: totalSections > 0 ? sectionCompletedCount / totalSections : 0,
        totalActiveSeconds,
        totalActiveMinutes: Math.floor(totalActiveSeconds / 60)
      },
      recentActivity: recentSummaries.map(s => ({
        sectionId: s.section.id,
        sectionName: s.section.name,
        moduleName: s.section.module.name,
        courseName: s.section.module.course.name,
        lastActivity: s.lastHeartbeatAt,
        completed: s.sectionCompleted
      })),
      inProgress: inProgressSections
    });
  } catch (error: any) {
    console.error("获取学习进度失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
