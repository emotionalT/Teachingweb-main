import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus } from "@prisma/client";

// POST - 提交自学练习结果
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
    const { questionSetId, answers, correctCount, totalQuestions } = body;

    if (!questionSetId) {
      return NextResponse.json(
        { ok: false, error: "缺少 questionSetId" },
        { status: 400 }
      );
    }

    // 获取题目集信息
    const questionSet = await prisma.questionSet.findUnique({
      where: { id: questionSetId },
      select: {
        id: true,
        sectionId: true,
        section: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    if (!questionSet) {
      return NextResponse.json(
        { ok: false, error: "题目集不存在" },
        { status: 404 }
      );
    }

    if (!questionSet.sectionId) {
      return NextResponse.json(
        { ok: false, error: "题目集未关联 Section" },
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

    // 检查 Section 是否在激活的快照中
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: studentClass.id,
        status: ScopeSnapshotStatus.ACTIVE,
        items: {
          some: { sectionId: questionSet.sectionId }
        }
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json(
        { ok: false, error: "该题目集不在可学习范围内" },
        { status: 403 }
      );
    }

    // 创建练习会话记录
    const practiceSession = await prisma.practiceSession.create({
      data: {
        studentId: me.id,
        setId: questionSetId,
        sectionId: questionSet.sectionId,
        type: "practice",
        mode: "self_initiated",
        totalQuestions: totalQuestions || 0,
        correct: correctCount || 0,
        status: "completed",
        startedAt: new Date(),
        completedAt: new Date(),
        configSnapshot: JSON.stringify({ answers })
      }
    });

    console.log("练习记录已保存:", {
      sessionId: practiceSession.id,
      studentId: me.id,
      sectionId: questionSet.sectionId,
      correct: correctCount,
      total: totalQuestions
    });

    return NextResponse.json({
      ok: true,
      sessionId: practiceSession.id,
      sectionId: questionSet.sectionId,
      correctRate: totalQuestions > 0 ? correctCount / totalQuestions : 0
    });
  } catch (error: any) {
    console.error("提交练习失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
