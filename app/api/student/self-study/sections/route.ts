import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus } from "@prisma/client";

// GET - 获取学生可学习的 Section 列表
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    // 获取学生的班级
    const studentClass = await prisma.class.findFirst({
      where: {
        students: {
          some: { id: me.id }
        },
        learningMode: LearningMode.SELF_STUDY
      },
      select: {
        id: true,
        name: true,
        learningMode: true
      }
    });

    if (!studentClass) {
      return NextResponse.json({
        ok: true,
        sections: [],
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
          include: {
            section: {
              include: {
                _count: {
                  select: { contentBlocks: true }
                },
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

    if (!activeSnapshot || activeSnapshot.items.length === 0) {
      return NextResponse.json({
        ok: true,
        sections: [],
        message: "教师尚未配置可学习内容"
      });
    }

    // 获取学生在这些 Section 的学习进度
    const sectionIds = activeSnapshot.items.map(item => item.sectionId);
    const summaries = await prisma.learningSummary.findMany({
      where: {
        studentId: me.id,
        classId: studentClass.id,
        sectionId: { in: sectionIds }
      },
      select: {
        sectionId: true,
        readingCompleted: true,
        practiceCompleted: true,
        sectionCompleted: true,
        totalActiveSeconds: true,
        coverageBuckets: true
      }
    });

    const summaryMap = new Map(summaries.map(s => [s.sectionId, s]));

    // 按课程和模块分组
    const sectionsWithProgress = activeSnapshot.items.map(item => {
      const summary = summaryMap.get(item.sectionId);
      const coverageBuckets = summary?.coverageBuckets as number[] || [];

      return {
        id: item.section.id,
        name: item.section.name,
        description: item.section.description,
        contentBlockCount: item.section._count.contentBlocks,
        module: {
          id: item.section.module.id,
          name: item.section.module.name
        },
        course: {
          id: item.section.module.course.id,
          name: item.section.module.course.name,
          subject: item.section.module.course.subject
        },
        progress: {
          readingCompleted: summary?.readingCompleted || false,
          practiceCompleted: summary?.practiceCompleted || false,
          sectionCompleted: summary?.sectionCompleted || false,
          totalActiveSeconds: summary?.totalActiveSeconds || 0,
          coverageRate: coverageBuckets.length / 10
        }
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
        sections: typeof sectionsWithProgress;
      }>;
    }>();

    for (const section of sectionsWithProgress) {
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

    // 转换为数组格式
    const courses = Array.from(courseMap.values()).map(course => ({
      id: course.id,
      name: course.name,
      subject: course.subject,
      modules: Array.from(course.modules.values())
    }));

    // 计算整体进度
    const totalSections = sectionsWithProgress.length;
    const completedSections = sectionsWithProgress.filter(s => s.progress.sectionCompleted).length;

    return NextResponse.json({
      ok: true,
      class: {
        id: studentClass.id,
        name: studentClass.name
      },
      snapshot: {
        id: activeSnapshot.id,
        effectiveAt: activeSnapshot.effectiveAt
      },
      courses,
      summary: {
        totalSections,
        completedSections,
        completionRate: totalSections > 0 ? completedSections / totalSections : 0
      }
    });
  } catch (error: any) {
    console.error("获取可学习列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
