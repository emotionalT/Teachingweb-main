import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus } from "@prisma/client";
import { calculateSectionRequiredTime } from "@/lib/self-study/progress-calculator";

// GET - 获取 Section 详情和内容
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id: sectionId } = await params;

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
      return NextResponse.json(
        { ok: false, error: "您的班级未开启自学模式" },
        { status: 403 }
      );
    }

    // 检查 Section 是否在激活的快照中
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: studentClass.id,
        status: ScopeSnapshotStatus.ACTIVE,
        items: {
          some: { sectionId }
        }
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json(
        { ok: false, error: "该 Section 不在可学习范围内" },
        { status: 403 }
      );
    }

    // 获取 Section 详情
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
      include: {
        contentBlocks: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            type: true,
            content: true,
            order: true,
            mediaType: true,
            mediaUrl: true,
            estimatedMinutes: true,
            // 加载互动组件（函数图像等）
            widgets: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                type: true,
                config: true,
                marker: true,
                title: true,
              }
            }
          }
        },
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
        },
        questionSets: {
          where: { status: "active" },
          select: {
            id: true,
            name: true,
            description: true,
            _count: {
              select: { questions: true }
            }
          }
        }
      }
    });

    if (!section || section.status !== "active") {
      return NextResponse.json(
        { ok: false, error: "Section 不存在或已归档" },
        { status: 404 }
      );
    }

    // 获取学习进度
    const summary = await prisma.learningSummary.findUnique({
      where: {
        studentId_sectionId_classId: {
          studentId: me.id,
          sectionId,
          classId: studentClass.id
        }
      }
    });

    // 获取完成配置
    const completionConfig = await prisma.sectionCompletionConfig.findUnique({
      where: { sectionId }
    });

    const coverageBuckets = summary?.coverageBuckets as number[] || [];

    // Calculate required reading time from content
    const contentBlocksForCalc = section.contentBlocks.map(block => ({
      content: block.content,
      mediaType: block.mediaType,
      estimatedMinutes: block.estimatedMinutes
    }));
    const calculatedMinActiveSeconds = calculateSectionRequiredTime(contentBlocksForCalc);

    // Apply profile multiplier
    const profile = completionConfig?.profile || "NORMAL";
    const profileMultiplier: Record<string, number> = {
      LIGHT: 0.7,
      NORMAL: 1.0,
      HEAVY: 1.3
    };
    const minActiveSeconds = completionConfig?.minActiveSeconds ??
      Math.round(calculatedMinActiveSeconds * (profileMultiplier[profile] || 1.0));

    return NextResponse.json({
      ok: true,
      section: {
        id: section.id,
        name: section.name,
        description: section.description,
        contentBlocks: section.contentBlocks,
        contentBlockCount: section._count.contentBlocks,
        module: {
          id: section.module.id,
          name: section.module.name
        },
        course: {
          id: section.module.course.id,
          name: section.module.course.name,
          subject: section.module.course.subject
        },
        questionSets: section.questionSets.map(qs => ({
          id: qs.id,
          name: qs.name,
          description: qs.description,
          questionCount: qs._count.questions
        }))
      },
      progress: summary ? {
        totalActiveSeconds: summary.totalActiveSeconds,
        coverageBuckets,
        coverageRate: coverageBuckets.length / 10,
        readingCompleted: summary.readingCompleted,
        readingCompletedAt: summary.readingCompletedAt,
        practiceCompleted: summary.practiceCompleted,
        practiceCompletedAt: summary.practiceCompletedAt,
        practiceAttemptCount: summary.practiceAttemptCount,
        lastPracticeCorrectRate: summary.lastPracticeCorrectRate,
        sectionCompleted: summary.sectionCompleted,
        sectionCompletedAt: summary.sectionCompletedAt
      } : null,
      completionRules: {
        profile,
        minCoverageRate: completionConfig?.minCoverageRate ?? 0.7,
        minActiveSeconds,
        requiredQuestionSetIds: completionConfig?.requiredQuestionSetIds,
        requiredCorrectRate: completionConfig?.requiredCorrectRate ?? 0.6
      },
      class: {
        id: studentClass.id,
        name: studentClass.name
      }
    });
  } catch (error: any) {
    console.error("获取 Section 详情失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
