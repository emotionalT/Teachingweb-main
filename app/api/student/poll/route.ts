import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET: 获取投票结果
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.id) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const widgetId = searchParams.get("widgetId");
    const taskId = searchParams.get("taskId");

    if (!widgetId || !taskId) {
      return NextResponse.json(
        { error: "缺少 widgetId 或 taskId" },
        { status: 400 }
      );
    }

    // 获取该任务下该投票组件的所有投票
    const votes = await prisma.pollVote.findMany({
      where: {
        widgetId,
        taskId,
      },
      select: {
        option: true,
      },
    });

    // 统计每个选项的票数
    const results: Record<string, number> = {};
    votes.forEach((vote: { option: string }) => {
      results[vote.option] = (results[vote.option] || 0) + 1;
    });

    // 检查当前用户是否已投票
    const userVote = await prisma.pollVote.findUnique({
      where: {
        widgetId_taskId_userId: {
          widgetId,
          taskId,
          userId: user.id,
        },
      },
    });

    return NextResponse.json({
      ok: true,
      results,
      totalVotes: votes.length,
      hasVoted: !!userVote,
      userOption: userVote?.option || null,
    });
  } catch (error) {
    console.error("获取投票结果失败:", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

// POST: 提交投票
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.id) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const body = await request.json();
    const { widgetId, taskId, option } = body;

    if (!widgetId || !taskId || !option) {
      return NextResponse.json(
        { error: "缺少必要参数" },
        { status: 400 }
      );
    }

    // 检查用户是否已投票
    const existingVote = await prisma.pollVote.findUnique({
      where: {
        widgetId_taskId_userId: {
          widgetId,
          taskId,
          userId: user.id,
        },
      },
    });

    if (existingVote) {
      return NextResponse.json(
        { error: "您已经投过票了" },
        { status: 400 }
      );
    }

    // 创建投票记录
    await prisma.pollVote.create({
      data: {
        widgetId,
        taskId,
        userId: user.id,
        option,
      },
    });

    // 返回更新后的结果
    const votes = await prisma.pollVote.findMany({
      where: {
        widgetId,
        taskId,
      },
      select: {
        option: true,
      },
    });

    const results: Record<string, number> = {};
    votes.forEach((vote: { option: string }) => {
      results[vote.option] = (results[vote.option] || 0) + 1;
    });

    return NextResponse.json({
      ok: true,
      results,
      totalVotes: votes.length,
      hasVoted: true,
      userOption: option,
    });
  } catch (error) {
    console.error("投票失败:", error);
    return NextResponse.json({ error: "投票失败" }, { status: 500 });
  }
}
