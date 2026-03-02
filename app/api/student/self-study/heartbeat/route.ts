import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus, CompletionProfile } from "@prisma/client";
import {
  calculateSectionRequiredTime,
  checkReadingCompleted,
  isMediaBlock,
  ContentBlockForCalc
} from "@/lib/self-study/progress-calculator";

// Profile 配置（覆盖率桶数和正确率）
const PROFILE_CONFIGS = {
  LIGHT: { minCoverageBuckets: 5, correctRate: 0.5 },
  NORMAL: { minCoverageBuckets: 7, correctRate: 0.6 },
  HEAVY: { minCoverageBuckets: 9, correctRate: 0.8 }
};

// POST - 上报心跳
export async function POST(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const {
      sectionId,
      sessionId,
      scrollBucket,
      isActive,
      intervalMs,
      // 简化版：记录已查看的媒体块 ID
      viewedMediaBlockId
    } = body;

    // 验证参数
    if (!sectionId || !sessionId) {
      return NextResponse.json(
        { ok: false, error: "缺少必要参数 sectionId 或 sessionId" },
        { status: 400 }
      );
    }

    if (typeof scrollBucket !== "number" || scrollBucket < 0 || scrollBucket > 9) {
      return NextResponse.json(
        { ok: false, error: "scrollBucket 应为 0-9 的整数" },
        { status: 400 }
      );
    }

    if (typeof isActive !== "boolean") {
      return NextResponse.json(
        { ok: false, error: "isActive 应为布尔值" },
        { status: 400 }
      );
    }

    const interval = typeof intervalMs === "number" && intervalMs > 0 ? intervalMs : 10000;

    // 获取学生的自学班级
    const studentClass = await prisma.class.findFirst({
      where: {
        students: {
          some: { id: me.id }
        },
        learningMode: LearningMode.SELF_STUDY
      },
      select: {
        id: true
      }
    });

    if (!studentClass) {
      return NextResponse.json(
        { ok: false, error: "您的班级未开启自学模式" },
        { status: 403 }
      );
    }

    // 并行执行多个独立查询：检查范围、获取章节信息、获取完成配置
    const [activeSnapshot, section, completionConfig] = await Promise.all([
      // 检查 Section 是否在可学习范围内
      prisma.learnableScopeSnapshot.findFirst({
        where: {
          classId: studentClass.id,
          status: ScopeSnapshotStatus.ACTIVE,
          items: {
            some: { sectionId }
          }
        }
      }),
      // 获取 Section 信息（包含内容块用于计算时长）
      prisma.section.findUnique({
        where: { id: sectionId },
        select: {
          contentBlocks: {
            select: {
              id: true,
              content: true,
              mediaType: true,
              mediaUrl: true,
              estimatedMinutes: true
            },
            orderBy: { order: "asc" }
          }
        }
      }),
      // 获取完成配置
      prisma.sectionCompletionConfig.findUnique({
        where: { sectionId }
      })
    ]);

    if (!activeSnapshot) {
      return NextResponse.json(
        { ok: false, error: "该 Section 不在可学习范围内" },
        { status: 403 }
      );
    }

    // 并行执行：记录心跳 + 获取学习汇总
    const now = new Date();
    const [, existingSummary] = await Promise.all([
      // 记录心跳
      prisma.learningHeartbeat.create({
        data: {
          studentId: me.id,
          sectionId,
          sessionId,
          scrollBucket,
          isActive,
          intervalMs: interval
        }
      }),
      // 获取 Summary
      prisma.learningSummary.findUnique({
        where: {
          studentId_sectionId_classId: {
            studentId: me.id,
            sectionId,
            classId: studentClass.id
          }
        }
      })
    ]);

    const contentBlocks: ContentBlockForCalc[] = section?.contentBlocks || [];

    const profile = completionConfig?.profile || CompletionProfile.NORMAL;
    const config = PROFILE_CONFIGS[profile];

    // 计算最低覆盖率桶数
    const minCoverageBuckets = completionConfig?.minCoverageRate !== null
      ? Math.ceil((completionConfig?.minCoverageRate || 0.7) * 10)
      : config.minCoverageBuckets;
    const minCoverageRate = minCoverageBuckets / 10;

    if (!existingSummary) {
      // 创建新的 Summary
      const newCoverageBuckets = [scrollBucket];
      const newTotalSeconds = isActive ? Math.floor(interval / 1000) : 0;

      // 初始化已查看的媒体块列表
      const viewedMediaBlockIds: string[] = viewedMediaBlockId ? [viewedMediaBlockId] : [];

      // 使用简化的完成判定逻辑
      const readingResult = checkReadingCompleted(
        newTotalSeconds,
        newCoverageBuckets,
        contentBlocks,
        viewedMediaBlockIds,
        profile,
        minCoverageRate,
        completionConfig?.minActiveSeconds
      );

      await prisma.learningSummary.create({
        data: {
          studentId: me.id,
          sectionId,
          classId: studentClass.id,
          totalActiveSeconds: newTotalSeconds,
          coverageBuckets: newCoverageBuckets,
          // 使用 videoProgress 字段存储已查看的媒体块 ID 列表
          videoProgress: { viewedMediaBlockIds },
          readingCompleted: readingResult.completed,
          readingCompletedAt: readingResult.completed ? now : null,
          sectionCompleted: readingResult.completed, // 暂时不考虑练习
          sectionCompletedAt: readingResult.completed ? now : null,
          lastHeartbeatAt: now,
          ruleVersion: "v4.0-simplified",
          ruleConfig: {
            profile,
            minActiveSeconds: readingResult.requiredSeconds,
            minCoverageBuckets,
            mediaBlockCount: readingResult.totalMediaCount,
            textBlockCount: contentBlocks.length - readingResult.totalMediaCount
          }
        }
      });

      // 返回新创建的状态
      return NextResponse.json({
        ok: true,
        progress: {
          totalActiveSeconds: newTotalSeconds,
          coverageBuckets: newCoverageBuckets,
          coverageRate: readingResult.coverageRate,
          readingCompleted: readingResult.completed,
          practiceCompleted: false,
          sectionCompleted: readingResult.completed,
          mediaViewedCount: readingResult.mediaViewedCount,
          totalMediaCount: readingResult.totalMediaCount,
          allMediaViewed: readingResult.allMediaViewed
        },
        requirements: {
          minActiveSeconds: readingResult.requiredSeconds,
          minCoverageBuckets: Math.ceil(readingResult.effectiveCoverageRate * 10),
          minCoverageRate: readingResult.effectiveCoverageRate,
          totalMediaCount: readingResult.totalMediaCount
        }
      });
    } else {
      // 更新现有 Summary
      const existingBuckets = existingSummary.coverageBuckets as number[] || [];
      const newCoverageBuckets = existingBuckets.includes(scrollBucket)
        ? existingBuckets
        : [...existingBuckets, scrollBucket].sort((a, b) => a - b);

      const addedSeconds = isActive ? Math.floor(interval / 1000) : 0;
      const newTotalSeconds = existingSummary.totalActiveSeconds + addedSeconds;

      // 更新已查看的媒体块列表
      const existingVideoProgress = existingSummary.videoProgress as { viewedMediaBlockIds?: string[] } | null;
      const existingViewedIds = existingVideoProgress?.viewedMediaBlockIds || [];
      let viewedMediaBlockIds = [...existingViewedIds];
      if (viewedMediaBlockId && !viewedMediaBlockIds.includes(viewedMediaBlockId)) {
        viewedMediaBlockIds.push(viewedMediaBlockId);
      }

      const wasReadingCompleted = existingSummary.readingCompleted;

      // 使用简化的完成判定逻辑
      const readingResult = checkReadingCompleted(
        newTotalSeconds,
        newCoverageBuckets,
        contentBlocks,
        viewedMediaBlockIds,
        profile,
        minCoverageRate,
        completionConfig?.minActiveSeconds
      );
      const readingCompleted = readingResult.completed;

      // 检查是否需要检查练习完成状态
      let practiceCompleted = existingSummary.practiceCompleted;
      let sectionCompleted = existingSummary.sectionCompleted;

      // 如果有必做题单，检查练习完成状态
      const requiredQuestionSetIds = completionConfig?.requiredQuestionSetIds as string[] | null;
      if (requiredQuestionSetIds && requiredQuestionSetIds.length > 0 && !practiceCompleted) {
        const practiceSessions = await prisma.practiceSession.findMany({
          where: {
            studentId: me.id,
            setId: { in: requiredQuestionSetIds },
            completedAt: { not: null }
          },
          orderBy: { completedAt: "desc" },
          take: completionConfig?.practiceWindowSize || 10
        });

        if (practiceSessions.length > 0) {
          const totalCorrect = practiceSessions.reduce((sum, s) => sum + s.correct, 0);
          const totalQuestions = practiceSessions.reduce((sum, s) => sum + s.totalQuestions, 0);
          const correctRate = totalQuestions > 0 ? totalCorrect / totalQuestions : 0;

          if (correctRate >= (completionConfig?.requiredCorrectRate || 0.6)) {
            practiceCompleted = true;
          }
        }
      } else if (!requiredQuestionSetIds || requiredQuestionSetIds.length === 0) {
        // 没有必做题单，直接标记练习完成
        practiceCompleted = true;
      }

      // Section 完成 = 阅读完成 AND 练习完成
      sectionCompleted = readingCompleted && practiceCompleted;

      await prisma.learningSummary.update({
        where: { id: existingSummary.id },
        data: {
          totalActiveSeconds: newTotalSeconds,
          coverageBuckets: newCoverageBuckets,
          videoProgress: { viewedMediaBlockIds },
          readingCompleted,
          readingCompletedAt: readingCompleted && !wasReadingCompleted ? now : existingSummary.readingCompletedAt,
          practiceCompleted,
          practiceCompletedAt: practiceCompleted && !existingSummary.practiceCompleted ? now : existingSummary.practiceCompletedAt,
          sectionCompleted,
          sectionCompletedAt: sectionCompleted && !existingSummary.sectionCompleted ? now : existingSummary.sectionCompletedAt,
          lastHeartbeatAt: now,
          ruleVersion: "v4.0-simplified",
          ruleConfig: {
            profile,
            minActiveSeconds: readingResult.requiredSeconds,
            minCoverageBuckets,
            mediaBlockCount: readingResult.totalMediaCount,
            textBlockCount: contentBlocks.length - readingResult.totalMediaCount
          }
        }
      });

      // 返回更新后的状态
      return NextResponse.json({
        ok: true,
        progress: {
          totalActiveSeconds: newTotalSeconds,
          coverageBuckets: newCoverageBuckets,
          coverageRate: readingResult.coverageRate,
          readingCompleted,
          practiceCompleted,
          sectionCompleted,
          mediaViewedCount: readingResult.mediaViewedCount,
          totalMediaCount: readingResult.totalMediaCount,
          allMediaViewed: readingResult.allMediaViewed
        },
        requirements: {
          minActiveSeconds: readingResult.requiredSeconds,
          minCoverageBuckets: Math.ceil(readingResult.effectiveCoverageRate * 10),
          minCoverageRate: readingResult.effectiveCoverageRate,
          totalMediaCount: readingResult.totalMediaCount
        }
      });
    }
  } catch (error: any) {
    console.error("上报心跳失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
