import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus, LearningEventType } from "@prisma/client";

// POST - 记录学习事件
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
    const { sectionId, eventType, metadata } = body;

    // 验证参数
    if (!sectionId || !eventType) {
      return NextResponse.json(
        { ok: false, error: "缺少必要参数 sectionId 或 eventType" },
        { status: 400 }
      );
    }

    // 验证 eventType
    if (!Object.values(LearningEventType).includes(eventType)) {
      return NextResponse.json(
        { ok: false, error: "无效的 eventType" },
        { status: 400 }
      );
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
        id: true
      }
    });

    if (!studentClass) {
      return NextResponse.json(
        { ok: false, error: "您的班级未开启自学模式" },
        { status: 403 }
      );
    }

    // 检查 Section 是否在可学习范围内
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

    // 记录事件
    const event = await prisma.learningEvent.create({
      data: {
        studentId: me.id,
        sectionId,
        classId: studentClass.id,
        eventType,
        metadata: metadata || null
      }
    });

    return NextResponse.json({
      ok: true,
      event: {
        id: event.id,
        eventType: event.eventType,
        timestamp: event.timestamp
      }
    });
  } catch (error: any) {
    console.error("记录学习事件失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
