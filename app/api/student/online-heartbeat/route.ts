import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const HEARTBEAT_INTERVAL_S = 30; // 前端每30s发一次心跳
const MIN_GAP_S = 15; // 防刷：两次心跳最小间隔

export async function POST() {
  try {
    const me = await getCurrentUser();
    if (!me || me.role !== "student") {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const todayDate = new Date(dateStr);

    // 查找今天的记录
    const existing = await prisma.onlineDailyStats.findUnique({
      where: {
        studentId_date: {
          studentId: me.id,
          date: todayDate,
        },
      },
    });

    if (existing && existing.lastHeartbeat) {
      const gapSeconds = (now.getTime() - existing.lastHeartbeat.getTime()) / 1000;
      // 防刷：间隔太短则忽略
      if (gapSeconds < MIN_GAP_S) {
        return NextResponse.json({ ok: true, skipped: true });
      }
    }

    // 计算要累加的时间（心跳间隔，最多累加60s防止断线重连误差）
    const incrementSeconds = Math.min(HEARTBEAT_INTERVAL_S, 60);

    if (!existing) {
      // 首次心跳，创建记录
      await prisma.onlineDailyStats.create({
        data: {
          studentId: me.id,
          date: todayDate,
          totalSeconds: incrementSeconds,
          lastHeartbeat: now,
        },
      });
    } else {
      // 更新记录
      await prisma.onlineDailyStats.update({
        where: { id: existing.id },
        data: {
          totalSeconds: { increment: incrementSeconds },
          lastHeartbeat: now,
        },
      });
    }

    // 更新用户最后在线时间
    await prisma.user.update({
      where: { id: me.id },
      data: { lastOnlineAt: now },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("在线心跳记录失败:", error);
    return NextResponse.json({ ok: false, error: "操作失败" }, { status: 500 });
  }
}
