import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// 有效的 profile 值
const VALID_PROFILES = ["LIGHT", "NORMAL", "HEAVY"] as const;
type CompletionProfileType = typeof VALID_PROFILES[number];

// 默认配置
const DEFAULT_CONFIGS = {
  LIGHT: { minCoverageBuckets: 5, minActiveSecondsBase: 30, secondsPerBlock: 9, correctRate: 0.5 },
  NORMAL: { minCoverageBuckets: 7, minActiveSecondsBase: 45, secondsPerBlock: 12, correctRate: 0.6 },
  HEAVY: { minCoverageBuckets: 9, minActiveSecondsBase: 60, secondsPerBlock: 18, correctRate: 0.8 }
};

// GET - 获取 Section 完成配置
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;

    // 验证 Section 存在
    const section = await prisma.section.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        _count: {
          select: { contentBlocks: true }
        }
      }
    });

    if (!section) {
      return NextResponse.json({ ok: false, error: "Section 不存在" }, { status: 404 });
    }

    const contentBlockCount = section._count.contentBlocks;

    // 获取配置（如果存在）
    const config = await prisma.sectionCompletionConfig.findUnique({
      where: { sectionId: id }
    });

    if (config) {
      return NextResponse.json({
        ok: true,
        config: {
          id: config.id,
          sectionId: config.sectionId,
          profile: config.profile,
          minCoverageRate: config.minCoverageRate,
          minActiveSeconds: config.minActiveSeconds,
          requiredQuestionSetIds: config.requiredQuestionSetIds,
          requiredCorrectRate: config.requiredCorrectRate,
          practiceWindowSize: config.practiceWindowSize,
          createdAt: config.createdAt,
          updatedAt: config.updatedAt
        },
        defaults: DEFAULT_CONFIGS,
        section: {
          id: section.id,
          name: section.name,
          contentBlockCount
        }
      });
    }

    // 返回默认配置
    return NextResponse.json({
      ok: true,
      config: null,
      defaults: DEFAULT_CONFIGS,
      section: {
        id: section.id,
        name: section.name,
        contentBlockCount
      }
    });
  } catch (error: any) {
    console.error("获取完成配置失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PUT - 更新 Section 完成配置
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const {
      profile,
      minCoverageRate,
      minActiveSeconds,
      requiredQuestionSetIds,
      requiredCorrectRate,
      practiceWindowSize
    } = body;

    // 验证 Section 存在
    const section = await prisma.section.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!section) {
      return NextResponse.json({ ok: false, error: "Section 不存在" }, { status: 404 });
    }

    // 验证 profile
    if (profile && !VALID_PROFILES.includes(profile)) {
      return NextResponse.json(
        { ok: false, error: "无效的 profile，应为 LIGHT, NORMAL 或 HEAVY" },
        { status: 400 }
      );
    }

    // 验证数值范围
    if (minCoverageRate !== undefined && (minCoverageRate < 0 || minCoverageRate > 1)) {
      return NextResponse.json(
        { ok: false, error: "minCoverageRate 应在 0-1 之间" },
        { status: 400 }
      );
    }

    if (requiredCorrectRate !== undefined && (requiredCorrectRate < 0 || requiredCorrectRate > 1)) {
      return NextResponse.json(
        { ok: false, error: "requiredCorrectRate 应在 0-1 之间" },
        { status: 400 }
      );
    }

    // 验证题单 ID（如果提供）
    if (requiredQuestionSetIds && Array.isArray(requiredQuestionSetIds) && requiredQuestionSetIds.length > 0) {
      const validSets = await prisma.questionSet.findMany({
        where: { id: { in: requiredQuestionSetIds } },
        select: { id: true }
      });
      const validIds = new Set(validSets.map(s => s.id));
      const invalidIds = requiredQuestionSetIds.filter((qid: string) => !validIds.has(qid));
      if (invalidIds.length > 0) {
        return NextResponse.json(
          { ok: false, error: `以下题单 ID 无效: ${invalidIds.join(", ")}` },
          { status: 400 }
        );
      }
    }

    // Upsert 配置
    const config = await prisma.sectionCompletionConfig.upsert({
      where: { sectionId: id },
      create: {
        sectionId: id,
        profile: profile || "NORMAL",
        minCoverageRate: minCoverageRate ?? null,
        minActiveSeconds: minActiveSeconds ?? null,
        requiredQuestionSetIds: requiredQuestionSetIds ?? null,
        requiredCorrectRate: requiredCorrectRate ?? 0.6,
        practiceWindowSize: practiceWindowSize ?? null
      },
      update: {
        ...(profile !== undefined && { profile }),
        ...(minCoverageRate !== undefined && { minCoverageRate }),
        ...(minActiveSeconds !== undefined && { minActiveSeconds }),
        ...(requiredQuestionSetIds !== undefined && { requiredQuestionSetIds }),
        ...(requiredCorrectRate !== undefined && { requiredCorrectRate }),
        ...(practiceWindowSize !== undefined && { practiceWindowSize })
      }
    });

    return NextResponse.json({
      ok: true,
      config: {
        id: config.id,
        sectionId: config.sectionId,
        profile: config.profile,
        minCoverageRate: config.minCoverageRate,
        minActiveSeconds: config.minActiveSeconds,
        requiredQuestionSetIds: config.requiredQuestionSetIds,
        requiredCorrectRate: config.requiredCorrectRate,
        practiceWindowSize: config.practiceWindowSize,
        createdAt: config.createdAt,
        updatedAt: config.updatedAt
      }
    });
  } catch (error: any) {
    console.error("更新完成配置失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
